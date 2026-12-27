import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  paperSchema,
  type Commitment,
  type CopyStatus,
  type CustodyEntry,
  type Envelope,
  type Exam,
  type Handoff,
  type Paper,
  type Profile,
  type Role,
  type Run,
  type Submission,
  type Timelock,
} from '@sealedtime/contracts';
import { AppError } from '../middleware/error.js';
import { env } from './env.js';

export interface ProfileRow {
  id: string;
  role: Role;
  display_name: string;
  sign_pub: string;
  box_pub: string;
  centre_code: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  telegram_chat_id: number | null;
}

export function mapProfileRow(row: ProfileRow): Profile {
  return {
    id: row.id,
    role: row.role,
    display_name: row.display_name,
    sign_pub: row.sign_pub,
    box_pub: row.box_pub,
    centre_code: row.centre_code,
    city: row.city,
    lat: row.lat,
    lng: row.lng,
    telegram_linked: row.telegram_chat_id !== null,
  };
}

export interface CreateProfileInput {
  id: string;
  role: Role;
  display_name: string;
  sign_pub: string;
  box_pub: string;
  centre_code: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
}

export interface ApiAuthAdapter {
  getUserIdFromToken(token: string): Promise<string | null>;
  getProfileById(userId: string): Promise<Profile | null>;
  listProfiles(role?: Role): Promise<Profile[]>;
  createProfile(input: CreateProfileInput): Promise<Profile>;
}

export interface ExamParticipantRecord {
  profile: Profile;
  role: Role;
}

export interface ExamReleaseRecord {
  custodian_id: string;
  released_at: string;
}

export interface ExamDetailRecords {
  exam: Exam;
  participants: ExamParticipantRecord[];
  submittedSetterIds: string[];
  claimedCustodianIds: string[];
  releases: ExamReleaseRecord[];
  fallbackApprovalsCount: number;
  ciphertextReceivedCentreIds: string[];
  issuedRunsByCentre: Record<string, number>;
  submissionsCount: number;
}

export interface ExamReleaseStatusRecords {
  exam: Exam;
  custodians: Array<{ custodian_id: string; display_name: string }>;
  releases: ExamReleaseRecord[];
  fallbackApprovalsCount: number;
}

export interface ExamCiphertextResponse {
  ciphertext_b64: string;
  ciphertext_sha256: string;
  merkle_root: string;
  num_questions: number;
  timelock: Timelock;
}

export interface MyShareResponse {
  envelope: Envelope;
  share_sha256: string;
  claimed_at: string | null;
}

export interface MyReleaseItem {
  custodian_id: string;
  envelope: Envelope;
  share_sha256: string;
}

export interface MyReleasesResponse {
  k: number;
  released_count: number;
  items: MyReleaseItem[];
}

export interface ExamCustodyResponse {
  entries: CustodyEntry[];
  head_hash: string;
}

export interface ApiExamAdapter {
  listExamsForUser(userId: string): Promise<Exam[]>;
  getExamDetailRecords(examId: string, callerId: string): Promise<ExamDetailRecords | null>;
  getExamReleaseStatusRecords(
    examId: string,
    callerId: string
  ): Promise<ExamReleaseStatusRecords | null>;
  getExamSubmissions(examId: string, callerId: string): Promise<Submission[] | null>;
  getExamCiphertext(examId: string, callerId: string): Promise<ExamCiphertextResponse | null>;
  getMyShare(examId: string, callerId: string): Promise<MyShareResponse | null>;
  getMyReleases(examId: string, callerId: string): Promise<MyReleasesResponse | null>;
  getExamRuns(examId: string, callerId: string, callerRole: Role): Promise<Run[] | null>;
  getExamCustody(examId: string, callerId: string): Promise<ExamCustodyResponse | null>;
  getPublicCommitment(examId: string): Promise<Commitment | null>;
  getPublicReveal(examId: string): Promise<Paper | null>;
  getPublicCopyStatus(token: string): Promise<CopyStatus>;
  setDemoReleaseAt(examId: string, releaseAt: string): Promise<Exam | null>;
  getHandoffByCode(code: string): Promise<Handoff | null>;
  tamperDemoCustody(
    examId: string,
    input: { seq: number; field: 'note' | 'event_type'; value: string }
  ): Promise<{ tampered: true; seq: number } | null>;
  restoreDemoCustody(examId: string): Promise<{ restored: true } | null>;
}

export function createSupabaseClient(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new AppError('INTERNAL', 'Supabase environment variables are not configured');
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function createSupabaseAuthAdapter(client?: SupabaseClient): ApiAuthAdapter {
  let cachedClient = client;
  const getClient = (): SupabaseClient => {
    if (!cachedClient) {
      cachedClient = createSupabaseClient();
    }
    return cachedClient;
  };

  return {
    async getUserIdFromToken(token: string): Promise<string | null> {
      const { data, error } = await getClient().auth.getUser(token);
      if (error || !data.user) {
        return null;
      }
      return data.user.id;
    },

    async getProfileById(userId: string): Promise<Profile | null> {
      const { data, error } = await getClient()
        .from('profiles')
        .select('id, role, display_name, sign_pub, box_pub, centre_code, city, lat, lng, telegram_chat_id')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        throw new AppError('INTERNAL', 'Failed to load user profile');
      }
      if (!data) {
        return null;
      }
      return mapProfileRow(data as ProfileRow);
    },

    async listProfiles(role?: Role): Promise<Profile[]> {
      let query = getClient()
        .from('profiles')
        .select('id, role, display_name, sign_pub, box_pub, centre_code, city, lat, lng, telegram_chat_id');

      if (role) {
        query = query.eq('role', role);
      }

      const { data, error } = await query;
      if (error) {
        throw new AppError('INTERNAL', 'Failed to load participants');
      }

      return ((data ?? []) as ProfileRow[]).map(mapProfileRow);
    },

    async createProfile(input: CreateProfileInput): Promise<Profile> {
      const { data, error } = await getClient()
        .from('profiles')
        .insert({
          id: input.id,
          role: input.role,
          display_name: input.display_name,
          sign_pub: input.sign_pub,
          box_pub: input.box_pub,
          centre_code: input.centre_code,
          city: input.city,
          lat: input.lat,
          lng: input.lng,
        })
        .select('id, role, display_name, sign_pub, box_pub, centre_code, city, lat, lng, telegram_chat_id')
        .single();

      if (error) {
        if (error.code === '23505') {
          const msg = error.message?.toLowerCase().includes('centre_code')
            ? 'Centre code is already in use'
            : 'User profile is already enrolled';
          throw new AppError('CONFLICT', msg);
        }
        throw new AppError('INTERNAL', 'Failed to create user profile');
      }

      return mapProfileRow(data as ProfileRow);
    },
  };
}

const EXAM_PUBLIC_COLUMNS =
  'id, title, status, timelock_mode, threshold_k, total_n, release_at, assembler_id, num_questions, merkle_root, ciphertext_sha256, drand_round, sealed_at, closed_at, created_at';

export function mapPublicExam(exam: Exam): Exam {
  return {
    id: exam.id,
    title: exam.title,
    status: exam.status,
    timelock_mode: exam.timelock_mode,
    threshold_k: exam.threshold_k,
    total_n: exam.total_n,
    release_at: exam.release_at,
    assembler_id: exam.assembler_id,
    num_questions: exam.num_questions,
    merkle_root: exam.merkle_root,
    ciphertext_sha256: exam.ciphertext_sha256,
    drand_round: exam.drand_round,
    sealed_at: exam.sealed_at,
    closed_at: exam.closed_at,
    created_at: exam.created_at,
  };
}

export function createSupabaseExamAdapter(client?: SupabaseClient): ApiExamAdapter {
  let cachedClient = client;
  const getClient = (): SupabaseClient => {
    if (!cachedClient) {
      cachedClient = createSupabaseClient();
    }
    return cachedClient;
  };

  async function loadAuthorizedExamWithRole(
    db: SupabaseClient,
    examId: string,
    callerId: string,
    requiredRoles?: Role | Role[]
  ): Promise<{ exam: Exam; myRole: Role } | null> {
    const { data: examData, error: examError } = await db
      .from('exams')
      .select(EXAM_PUBLIC_COLUMNS)
      .eq('id', examId)
      .maybeSingle();

    if (examError) {
      throw new AppError('INTERNAL', 'Failed to load exam');
    }
    if (!examData) {
      return null;
    }

    const { data: callerRow, error: callerError } = await db
      .from('exam_participants')
      .select('role')
      .eq('exam_id', examId)
      .eq('profile_id', callerId)
      .maybeSingle();

    if (callerError) {
      throw new AppError('INTERNAL', 'Failed to verify exam access');
    }

    const exam = mapPublicExam(examData as Exam);
    const myRole =
      (callerRow as { role: Role } | null)?.role ??
      (exam.assembler_id === callerId ? 'authority' : null);

    const allowedRoles = requiredRoles
      ? Array.isArray(requiredRoles)
        ? requiredRoles
        : [requiredRoles]
      : null;

    if (!myRole || (allowedRoles && !allowedRoles.includes(myRole))) {
      throw new AppError('FORBIDDEN', 'You are not authorized to access this exam');
    }

    return { exam, myRole };
  }

  async function loadAuthorizedExam(
    db: SupabaseClient,
    examId: string,
    callerId: string,
    requiredRoles?: Role | Role[]
  ): Promise<Exam | null> {
    const authorized = await loadAuthorizedExamWithRole(db, examId, callerId, requiredRoles);
    return authorized ? authorized.exam : null;
  }

  return {
    async listExamsForUser(userId: string): Promise<Exam[]> {
      const db = getClient();

      const { data: participantRows, error: participantError } = await db
        .from('exam_participants')
        .select('exam_id')
        .eq('profile_id', userId);

      if (participantError) {
        throw new AppError('INTERNAL', 'Failed to load user exams');
      }

      const examIds = Array.from(
        new Set(((participantRows ?? []) as Array<{ exam_id: string }>).map((r) => r.exam_id))
      );

      let query = db
        .from('exams')
        .select(EXAM_PUBLIC_COLUMNS)
        .order('created_at', { ascending: false });

      if (examIds.length > 0) {
        query = query.or(`assembler_id.eq.${userId},id.in.(${examIds.join(',')})`);
      } else {
        query = query.eq('assembler_id', userId);
      }

      const { data: examRows, error: examsError } = await query;
      if (examsError) {
        throw new AppError('INTERNAL', 'Failed to load user exams');
      }

      return ((examRows ?? []) as Exam[]).map(mapPublicExam);
    },

    async getExamDetailRecords(examId: string, callerId: string): Promise<ExamDetailRecords | null> {
      const db = getClient();
      const exam = await loadAuthorizedExam(db, examId, callerId);
      if (!exam) {
        return null;
      }

      const [
        participantsRes,
        submissionsRes,
        shareEnvelopesRes,
        releasesRes,
        fallbackRes,
        custodyRes,
        runsRes,
      ] = await Promise.all([
        db
          .from('exam_participants')
          .select(
            'role, profiles(id, role, display_name, sign_pub, box_pub, centre_code, city, lat, lng, telegram_chat_id)'
          )
          .eq('exam_id', examId),
        db.from('submissions').select('setter_id').eq('exam_id', examId),
        db
          .from('share_envelopes')
          .select('custodian_id, claimed_at')
          .eq('exam_id', examId)
          .not('claimed_at', 'is', null),
        db.from('releases').select('custodian_id, released_at').eq('exam_id', examId),
        db.from('fallback_approvals').select('custodian_id').eq('exam_id', examId),
        db
          .from('custody_entries')
          .select('actor_id')
          .eq('exam_id', examId)
          .eq('event_type', 'ciphertext_received'),
        db.from('print_runs').select('centre_id').eq('exam_id', examId).eq('status', 'issued'),
      ]);

      if (
        participantsRes.error ||
        submissionsRes.error ||
        shareEnvelopesRes.error ||
        releasesRes.error ||
        fallbackRes.error ||
        custodyRes.error ||
        runsRes.error
      ) {
        throw new AppError('INTERNAL', 'Failed to load exam details');
      }

      const participants: ExamParticipantRecord[] = [];
      for (const row of (participantsRes.data ?? []) as Array<{
        role: Role;
        profiles: ProfileRow | ProfileRow[] | null;
      }>) {
        const profileRow = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        if (profileRow) {
          participants.push({
            profile: mapProfileRow(profileRow),
            role: row.role,
          });
        }
      }

      const submittedSetterIds = Array.from(
        new Set(
          ((submissionsRes.data ?? []) as Array<{ setter_id: string }>).map((r) => r.setter_id)
        )
      );

      const claimedCustodianIds = (
        (shareEnvelopesRes.data ?? []) as Array<{ custodian_id: string }>
      ).map((r) => r.custodian_id);

      const releases = (releasesRes.data ?? []) as ExamReleaseRecord[];
      const fallbackApprovalsCount = (fallbackRes.data ?? []).length;

      const ciphertextReceivedCentreIds = Array.from(
        new Set(
          ((custodyRes.data ?? []) as Array<{ actor_id: string | null }>)
            .map((r) => r.actor_id)
            .filter((id): id is string => id !== null)
        )
      );

      const issuedRunsByCentre: Record<string, number> = {};
      for (const row of (runsRes.data ?? []) as Array<{ centre_id: string }>) {
        issuedRunsByCentre[row.centre_id] = (issuedRunsByCentre[row.centre_id] ?? 0) + 1;
      }

      return {
        exam,
        participants,
        submittedSetterIds,
        claimedCustodianIds,
        releases,
        fallbackApprovalsCount,
        ciphertextReceivedCentreIds,
        issuedRunsByCentre,
        submissionsCount: (submissionsRes.data ?? []).length,
      };
    },

    async getExamReleaseStatusRecords(
      examId: string,
      callerId: string
    ): Promise<ExamReleaseStatusRecords | null> {
      const db = getClient();
      const exam = await loadAuthorizedExam(db, examId, callerId);
      if (!exam) {
        return null;
      }

      const [custodiansRes, releasesRes, fallbackRes] = await Promise.all([
        db
          .from('exam_participants')
          .select('profile_id, profiles(id, display_name)')
          .eq('exam_id', examId)
          .eq('role', 'custodian'),
        db.from('releases').select('custodian_id, released_at').eq('exam_id', examId),
        db.from('fallback_approvals').select('custodian_id').eq('exam_id', examId),
      ]);

      if (custodiansRes.error || releasesRes.error || fallbackRes.error) {
        throw new AppError('INTERNAL', 'Failed to load release status');
      }

      const custodians: Array<{ custodian_id: string; display_name: string }> = [];
      for (const row of (custodiansRes.data ?? []) as Array<{
        profile_id: string;
        profiles: { id: string; display_name: string } | Array<{ id: string; display_name: string }> | null;
      }>) {
        const profileRow = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        if (profileRow) {
          custodians.push({
            custodian_id: profileRow.id,
            display_name: profileRow.display_name,
          });
        }
      }

      return {
        exam,
        custodians,
        releases: (releasesRes.data ?? []) as ExamReleaseRecord[],
        fallbackApprovalsCount: (fallbackRes.data ?? []).length,
      };
    },

    async getExamSubmissions(examId: string, callerId: string): Promise<Submission[] | null> {
      const db = getClient();
      const exam = await loadAuthorizedExam(db, examId, callerId, 'authority');
      if (!exam) {
        return null;
      }

      const { data, error } = await db
        .from('submissions')
        .select('id, setter_id, section_label, envelope, created_at')
        .eq('exam_id', examId);

      if (error) {
        throw new AppError('INTERNAL', 'Failed to load submissions');
      }

      return ((data ?? []) as Submission[]).map((row) => ({
        id: row.id,
        setter_id: row.setter_id,
        section_label: row.section_label,
        envelope: row.envelope,
        created_at: row.created_at,
      }));
    },

    async getExamCiphertext(
      examId: string,
      callerId: string
    ): Promise<ExamCiphertextResponse | null> {
      const db = getClient();
      const exam = await loadAuthorizedExam(db, examId, callerId);
      if (!exam) {
        return null;
      }

      if (exam.status !== 'sealed' && exam.status !== 'released' && exam.status !== 'closed') {
        throw new AppError('CONFLICT', 'Exam ciphertext is only available once sealed');
      }

      const { data, error } = await db
        .from('exams')
        .select(
          'ciphertext_b64, ciphertext_sha256, merkle_root, num_questions, timelock_mode, drand_chain_hash, drand_round, tlock_ct'
        )
        .eq('id', examId)
        .single();

      if (error || !data) {
        throw new AppError('INTERNAL', 'Failed to load exam ciphertext');
      }

      const row = data as {
        ciphertext_b64: string | null;
        ciphertext_sha256: string | null;
        merkle_root: string | null;
        num_questions: number | null;
        timelock_mode: Timelock['mode'];
        drand_chain_hash: string | null;
        drand_round: number | null;
        tlock_ct: string | null;
      };

      if (
        !row.ciphertext_b64 ||
        !row.ciphertext_sha256 ||
        !row.merkle_root ||
        row.num_questions === null
      ) {
        throw new AppError('INTERNAL', 'Sealed exam ciphertext is incomplete');
      }

      return {
        ciphertext_b64: row.ciphertext_b64,
        ciphertext_sha256: row.ciphertext_sha256,
        merkle_root: row.merkle_root,
        num_questions: row.num_questions,
        timelock: {
          mode: row.timelock_mode,
          drand_chain_hash: row.timelock_mode === 'drand' ? row.drand_chain_hash : null,
          drand_round: row.timelock_mode === 'drand' ? row.drand_round : null,
          tlock_ct: row.timelock_mode === 'drand' ? row.tlock_ct : null,
        },
      };
    },

    async getMyShare(examId: string, callerId: string): Promise<MyShareResponse | null> {
      const db = getClient();
      const exam = await loadAuthorizedExam(db, examId, callerId, 'custodian');
      if (!exam) {
        return null;
      }

      if (exam.status !== 'sealed' && exam.status !== 'released' && exam.status !== 'closed') {
        throw new AppError('CONFLICT', 'Share is only available once exam is sealed');
      }

      const { data, error } = await db
        .from('share_envelopes')
        .select('envelope, share_sha256, claimed_at')
        .eq('exam_id', examId)
        .eq('custodian_id', callerId)
        .maybeSingle();

      if (error) {
        throw new AppError('INTERNAL', 'Failed to load share envelope');
      }
      if (!data) {
        throw new AppError('NOT_FOUND', 'Share envelope not found');
      }

      const row = data as MyShareResponse;
      return {
        envelope: row.envelope,
        share_sha256: row.share_sha256,
        claimed_at: row.claimed_at,
      };
    },

    async getMyReleases(examId: string, callerId: string): Promise<MyReleasesResponse | null> {
      const db = getClient();
      const exam = await loadAuthorizedExam(db, examId, callerId, ['centre', 'authority']);
      if (!exam) {
        return null;
      }

      const { data, error } = await db
        .from('releases')
        .select('custodian_id, share_sha256, envelopes')
        .eq('exam_id', examId);

      if (error) {
        throw new AppError('INTERNAL', 'Failed to load releases');
      }

      const rows = (data ?? []) as Array<{
        custodian_id: string;
        share_sha256: string;
        envelopes: Array<{ recipient_id: string; envelope: Envelope }> | null;
      }>;

      const items: MyReleaseItem[] = [];
      for (const row of rows) {
        const match = (row.envelopes ?? []).find((e) => e.recipient_id === callerId);
        if (match) {
          items.push({
            custodian_id: row.custodian_id,
            envelope: match.envelope,
            share_sha256: row.share_sha256,
          });
        }
      }

      return {
        k: exam.threshold_k,
        released_count: rows.length,
        items,
      };
    },

    async getExamRuns(examId: string, callerId: string, callerRole: Role): Promise<Run[] | null> {
      const db = getClient();
      const authorized = await loadAuthorizedExamWithRole(db, examId, callerId, [
        'centre',
        'authority',
      ]);
      if (!authorized) {
        return null;
      }
      if (authorized.myRole !== callerRole) {
        throw new AppError('FORBIDDEN', 'You are not authorized to access this exam');
      }

      let query = db
        .from('print_runs')
        .select('exam_id, centre_id, run_no, status, offline, created_at, profiles(centre_code)')
        .eq('exam_id', examId)
        .order('run_no', { ascending: true });

      if (authorized.myRole === 'centre') {
        query = query.eq('centre_id', callerId);
      }

      const { data, error } = await query;

      if (error) {
        throw new AppError('INTERNAL', 'Failed to load print runs');
      }

      const rows = (data ?? []) as Array<{
        exam_id: string;
        centre_id: string;
        run_no: number;
        status: 'reserved' | 'issued';
        offline: boolean;
        created_at: string;
        profiles: { centre_code: string | null } | Array<{ centre_code: string | null }> | null;
      }>;

      return rows.map((row) => {
        const profileRow = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        return {
          exam_id: row.exam_id,
          centre_id: row.centre_id,
          centre_code: profileRow?.centre_code ?? '',
          run_no: row.run_no,
          status: row.status,
          offline: row.offline,
          created_at: row.created_at,
        };
      });
    },

    async getExamCustody(examId: string, callerId: string): Promise<ExamCustodyResponse | null> {
      const db = getClient();
      const exam = await loadAuthorizedExam(db, examId, callerId);
      if (!exam) {
        return null;
      }

      const { data, error } = await db
        .from('custody_entries')
        .select(
          'exam_id, seq, actor_id, actor_role, signer, event_type, subject_hash, note, client_ts, nonce, signature, prev_hash, entry_hash, created_at'
        )
        .eq('exam_id', examId)
        .order('seq', { ascending: true });

      if (error) {
        throw new AppError('INTERNAL', 'Failed to load custody log');
      }

      const rows = (data ?? []) as CustodyEntry[];
      const entries: CustodyEntry[] = rows.map((row) => ({
        exam_id: row.exam_id,
        seq: row.seq,
        actor_id: row.actor_id,
        actor_role: row.actor_role,
        signer: row.signer,
        event_type: row.event_type,
        subject_hash: row.subject_hash,
        note: row.note,
        client_ts: row.client_ts,
        nonce: row.nonce,
        signature: row.signature,
        prev_hash: row.prev_hash,
        entry_hash: row.entry_hash,
        created_at: row.created_at,
      }));

      const head_hash =
        entries.length > 0 ? entries[entries.length - 1].entry_hash : '0'.repeat(64);

      return {
        entries,
        head_hash,
      };
    },

    async getPublicCommitment(examId: string): Promise<Commitment | null> {
      const db = getClient();
      const { data, error } = await db
        .from('exams')
        .select('id, title, status, merkle_root, ciphertext_sha256, sealed_at, release_at, closed_at')
        .eq('id', examId)
        .maybeSingle();

      if (error) {
        throw new AppError('INTERNAL', 'Failed to load exam commitment');
      }
      if (!data) {
        return null;
      }

      const row = data as {
        id: string;
        title: string;
        status: Exam['status'];
        merkle_root: string | null;
        ciphertext_sha256: string | null;
        sealed_at: string | null;
        release_at: string;
        closed_at: string | null;
      };

      return {
        exam_id: row.id,
        title: row.title,
        status: row.status,
        merkle_root: row.merkle_root,
        ciphertext_sha256: row.ciphertext_sha256,
        sealed_at: row.sealed_at,
        release_at: row.release_at,
        closed_at: row.closed_at,
        revealed: row.status === 'closed',
      };
    },

    async getPublicReveal(examId: string): Promise<Paper | null> {
      const db = getClient();
      const { data, error } = await db
        .from('exams')
        .select('status, reveal_json')
        .eq('id', examId)
        .maybeSingle();

      if (error) {
        throw new AppError('INTERNAL', 'Failed to load exam reveal');
      }
      if (!data) {
        return null;
      }

      const row = data as {
        status: Exam['status'];
        reveal_json: unknown;
      };

      if (row.status !== 'closed') {
        throw new AppError('CONFLICT', 'Exam reveal is only available once closed');
      }

      if (row.reveal_json === null || row.reveal_json === undefined) {
        throw new AppError('INTERNAL', 'Closed exam reveal is missing');
      }

      const parsed = paperSchema.safeParse(row.reveal_json);
      if (!parsed.success) {
        throw new AppError('INTERNAL', 'Closed exam reveal is invalid');
      }

      return parsed.data;
    },

    async getPublicCopyStatus(token: string): Promise<CopyStatus> {
      const db = getClient();
      const { data, error } = await db
        .from('print_runs')
        .select('status, issued_at, exams(title, status, merkle_root)')
        .eq('auth_token', token)
        .maybeSingle();

      if (error) {
        throw new AppError('INTERNAL', 'Failed to verify copy token');
      }
      if (!data) {
        return { valid: false };
      }

      const row = data as {
        status: 'reserved' | 'issued';
        issued_at: string | null;
        exams:
          | { title: string; status: Exam['status']; merkle_root: string | null }
          | Array<{ title: string; status: Exam['status']; merkle_root: string | null }>
          | null;
      };

      if (row.status !== 'issued') {
        return { valid: false };
      }

      const examRow = Array.isArray(row.exams) ? row.exams[0] : row.exams;
      if (!examRow) {
        throw new AppError('INTERNAL', 'Copy token exam metadata is missing');
      }

      return {
        valid: true,
        exam_title: examRow.title,
        exam_status: examRow.status,
        ...(row.issued_at ? { issued_at: row.issued_at } : {}),
        merkle_root: examRow.merkle_root,
      };
    },

    async setDemoReleaseAt(examId: string, releaseAt: string): Promise<Exam | null> {
      const db = getClient();
      const { data: examData, error: examError } = await db
        .from('exams')
        .select(EXAM_PUBLIC_COLUMNS)
        .eq('id', examId)
        .maybeSingle();

      if (examError) {
        throw new AppError('INTERNAL', 'Failed to load exam');
      }
      if (!examData) {
        return null;
      }

      const exam = mapPublicExam(examData as Exam);
      const allowedStatuses: Exam['status'][] =
        exam.timelock_mode === 'drand'
          ? ['draft', 'collecting']
          : ['draft', 'collecting', 'sealed'];

      if (!allowedStatuses.includes(exam.status)) {
        throw new AppError(
          'CONFLICT',
          'Cannot update release time in the current exam status'
        );
      }

      const { data: updatedData, error: updateError } = await db
        .from('exams')
        .update({ release_at: releaseAt })
        .eq('id', examId)
        .eq('timelock_mode', exam.timelock_mode)
        .in('status', allowedStatuses)
        .select(EXAM_PUBLIC_COLUMNS)
        .maybeSingle();

      if (updateError) {
        throw new AppError('INTERNAL', 'Failed to update exam release time');
      }
      if (!updatedData) {
        throw new AppError(
          'CONFLICT',
          'Cannot update release time in the current exam status'
        );
      }

      return mapPublicExam(updatedData as Exam);
    },

    async getHandoffByCode(code: string): Promise<Handoff | null> {
      const db = getClient();
      const { data, error } = await db
        .from('handoffs')
        .select('code, exam_id, from_id, to_id, item_label, item_hash, status, created_at, accepted_at')
        .eq('code', code)
        .maybeSingle();

      if (error) {
        throw new AppError('INTERNAL', 'Failed to load handoff');
      }
      if (!data) {
        return null;
      }

      const row = data as Handoff;
      return {
        code: row.code,
        exam_id: row.exam_id,
        from_id: row.from_id,
        to_id: row.to_id,
        item_label: row.item_label,
        item_hash: row.item_hash,
        status: row.status,
        created_at: row.created_at,
        accepted_at: row.accepted_at,
      };
    },

    async tamperDemoCustody(
      examId: string,
      input: { seq: number; field: 'note' | 'event_type'; value: string }
    ): Promise<{ tampered: true; seq: number } | null> {
      const db = getClient();
      const { data, error } = await db.rpc('demo_tamper_custody', {
        p_exam_id: examId,
        p_seq: input.seq,
        p_field: input.field,
        p_value: input.value,
      });

      if (error) {
        if (error.code === '23505') {
          throw new AppError('CONFLICT', 'Custody entry already has a tamper backup');
        }
        throw new AppError('INTERNAL', 'Failed to tamper custody entry');
      }

      const result = data as { status?: string; seq?: number } | null;
      switch (result?.status) {
        case 'exam_not_found':
          return null;
        case 'entry_not_found':
          throw new AppError('NOT_FOUND', 'Custody entry not found');
        case 'already_backed_up':
          throw new AppError('CONFLICT', 'Custody entry already has a tamper backup');
        case 'tampered':
          return { tampered: true, seq: result.seq ?? input.seq };
        default:
          throw new AppError('INTERNAL', 'Failed to tamper custody entry');
      }
    },

    async restoreDemoCustody(examId: string): Promise<{ restored: true } | null> {
      const db = getClient();
      const { data, error } = await db.rpc('demo_restore_custody', {
        p_exam_id: examId,
      });

      if (error) {
        throw new AppError('INTERNAL', 'Failed to restore custody entry');
      }

      const result = data as { status?: string } | null;
      switch (result?.status) {
        case 'exam_not_found':
          return null;
        case 'no_backup':
          throw new AppError('CONFLICT', 'No custody tamper backup exists for this exam');
        case 'restored':
          return { restored: true };
        default:
          throw new AppError('INTERNAL', 'Failed to restore custody entry');
      }
    },
  };
}
