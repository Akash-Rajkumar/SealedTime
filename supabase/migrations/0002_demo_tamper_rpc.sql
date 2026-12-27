-- Atomic demo tamper & restore RPCs for Routes #34 and #35 (CCR-14).
-- Each function executes in a single PostgreSQL transaction; any exception
-- rolls back all backup, mutation, restore, and deletion writes.

create or replace function public.demo_tamper_custody(
  p_exam_id uuid,
  p_seq int,
  p_field text,
  p_value text
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_original jsonb;
begin
  if p_seq is null or p_seq < 1 then
    raise exception 'INVALID_SEQ';
  end if;

  if p_field is null or p_field not in ('note', 'event_type') or p_value is null or length(p_value) = 0 then
    raise exception 'INVALID_TAMPER_INPUT';
  end if;

  perform 1 from public.exams where id = p_exam_id for update;
  if not found then
    return jsonb_build_object('status', 'exam_not_found');
  end if;

  select to_jsonb(c)
  into v_original
  from public.custody_entries c
  where c.exam_id = p_exam_id and c.seq = p_seq
  for update;

  if v_original is null then
    return jsonb_build_object('status', 'entry_not_found');
  end if;

  begin
    insert into public.custody_tamper_backups (exam_id, seq, original)
    values (p_exam_id, p_seq, v_original);
  exception when unique_violation then
    return jsonb_build_object('status', 'already_backed_up');
  end;

  if p_field = 'note' then
    update public.custody_entries
    set note = p_value
    where exam_id = p_exam_id and seq = p_seq;
  elsif p_field = 'event_type' then
    update public.custody_entries
    set event_type = p_value
    where exam_id = p_exam_id and seq = p_seq;
  end if;

  return jsonb_build_object('status', 'tampered', 'seq', p_seq);
end;
$$;

create or replace function public.demo_restore_custody(
  p_exam_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_backup record;
  v_count int := 0;
begin
  perform 1 from public.exams where id = p_exam_id for update;
  if not found then
    return jsonb_build_object('status', 'exam_not_found');
  end if;

  for v_backup in
    select seq, original
    from public.custody_tamper_backups
    where exam_id = p_exam_id
    order by seq asc
    for update
  loop
    v_count := v_count + 1;

    update public.custody_entries
    set
      note = v_backup.original->>'note',
      event_type = v_backup.original->>'event_type'
    where exam_id = p_exam_id and seq = v_backup.seq;

    if not found then
      raise exception 'CUSTODY_ENTRY_MISSING';
    end if;
  end loop;

  if v_count = 0 then
    return jsonb_build_object('status', 'no_backup');
  end if;

  delete from public.custody_tamper_backups
  where exam_id = p_exam_id;

  return jsonb_build_object('status', 'restored');
end;
$$;

revoke all on function public.demo_tamper_custody(uuid, int, text, text) from public;
grant execute on function public.demo_tamper_custody(uuid, int, text, text) to service_role;

revoke all on function public.demo_restore_custody(uuid) from public;
grant execute on function public.demo_restore_custody(uuid) to service_role;
