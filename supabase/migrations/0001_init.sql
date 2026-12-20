create extension if not exists pgcrypto;

create type user_role     as enum ('authority','setter','custodian','centre');
create type exam_status   as enum ('draft','collecting','sealed','released','closed');
create type timelock_mode as enum ('beacon','drand');

create table profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  role             user_role not null,
  display_name     text not null,
  sign_pub         text not null,
  box_pub          text not null,
  centre_code      text unique,
  city             text,
  lat              double precision,
  lng              double precision,
  telegram_chat_id bigint,                -- T2-2 only
  created_at       timestamptz not null default now()
);

create table exams (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  status            exam_status not null default 'draft',
  timelock_mode     timelock_mode not null default 'beacon',
  threshold_k       int  not null check (threshold_k >= 2),
  total_n           int  not null check (total_n >= threshold_k),
  release_at        timestamptz not null,
  assembler_id      uuid not null references profiles(id),
  num_questions     int,
  ciphertext_b64    text,
  ciphertext_sha256 text,
  merkle_root       text,
  drand_chain_hash  text,                 -- T2-1 only
  drand_round       bigint,               -- T2-1 only
  tlock_ct          text,                 -- T2-1 only
  reveal_json       jsonb,
  sealed_at         timestamptz,
  closed_at         timestamptz,
  created_at        timestamptz not null default now()
);

create table exam_secrets (
  exam_id       uuid primary key references exams(id) on delete cascade,
  fp_master_b64 text not null
);

create table exam_participants (
  exam_id    uuid not null references exams(id) on delete cascade,
  profile_id uuid not null references profiles(id),
  role       user_role not null,
  primary key (exam_id, profile_id)
);

create table submissions (
  id            uuid primary key default gen_random_uuid(),
  exam_id       uuid not null references exams(id) on delete cascade,
  setter_id     uuid not null references profiles(id),
  section_label text not null,
  envelope      jsonb not null,
  created_at    timestamptz not null default now(),
  unique (exam_id, setter_id, section_label)
);

create table share_envelopes (
  exam_id      uuid not null references exams(id) on delete cascade,
  custodian_id uuid not null references profiles(id),
  envelope     jsonb not null,
  share_sha256 text not null,
  claimed_at   timestamptz,
  primary key (exam_id, custodian_id)
);

create table releases (
  id           uuid primary key default gen_random_uuid(),
  exam_id      uuid not null references exams(id) on delete cascade,
  custodian_id uuid not null references profiles(id),
  share_sha256 text not null,
  envelopes    jsonb not null,           -- [{recipient_id, envelope}]
  signature    text not null,
  released_at  timestamptz not null default now(),
  unique (exam_id, custodian_id)
);

create table fallback_approvals (
  exam_id      uuid not null references exams(id) on delete cascade,
  custodian_id uuid not null references profiles(id),
  signature    text not null,
  created_at   timestamptz not null default now(),
  primary key (exam_id, custodian_id)
);

create table print_runs (
  id         uuid primary key default gen_random_uuid(),
  exam_id    uuid not null references exams(id) on delete cascade,
  centre_id  uuid not null references profiles(id),
  run_no     int  not null,
  auth_token text not null unique,
  status     text not null default 'issued' check (status in ('reserved','issued')),
  offline    boolean not null default false,
  created_at timestamptz not null default now(),
  issued_at  timestamptz,
  unique (exam_id, centre_id, run_no)
);

create table custody_entries (
  exam_id      uuid not null references exams(id) on delete cascade,
  seq          int  not null,
  actor_id     uuid references profiles(id),
  actor_role   text not null,
  signer       text not null check (signer in ('actor','server')),
  event_type   text not null,
  subject_hash text,
  note         text,
  client_ts    text not null,
  nonce        text not null,
  signature    text not null,
  prev_hash    text not null,
  entry_hash   text not null,
  created_at   timestamptz not null default now(),
  primary key (exam_id, seq)
);

create table custody_tamper_backups (
  exam_id  uuid not null,
  seq      int  not null,
  original jsonb not null,
  primary key (exam_id, seq)
);

create table handoffs (
  code        text primary key,
  exam_id     uuid not null references exams(id) on delete cascade,
  from_id     uuid not null references profiles(id),
  to_id       uuid not null references profiles(id),
  item_label  text not null,
  item_hash   text not null,
  status      text not null default 'offered' check (status in ('offered','accepted')),
  created_at  timestamptz not null default now(),
  accepted_at timestamptz
);

create table alert_log (                  -- T2-2 only
  exam_id   uuid not null references exams(id) on delete cascade,
  kind      text not null,
  target_id uuid not null,
  sent_at   timestamptz not null default now(),
  primary key (exam_id, kind, target_id)
);

create table telegram_links (             -- T2-2 only
  code       text primary key,
  profile_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz
);

-- RLS: enabled everywhere, no policies (service role only).
alter table profiles enable row level security;
alter table exams enable row level security;
alter table exam_secrets enable row level security;
alter table exam_participants enable row level security;
alter table submissions enable row level security;
alter table share_envelopes enable row level security;
alter table releases enable row level security;
alter table fallback_approvals enable row level security;
alter table print_runs enable row level security;
alter table custody_entries enable row level security;
alter table custody_tamper_backups enable row level security;
alter table handoffs enable row level security;
alter table alert_log enable row level security;
alter table telegram_links enable row level security;
