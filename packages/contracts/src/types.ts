export type UUID = string;
export type B64 = string;
export type Hex = string;
export type ISO = string;

export type Role = 'authority' | 'setter' | 'custodian' | 'centre';
export type ExamStatus = 'draft' | 'collecting' | 'sealed' | 'released' | 'closed';
export type TimelockMode = 'beacon' | 'drand';
export type OptId = 'A' | 'B' | 'C' | 'D';
export type EventType =
  | 'exam_created'
  | 'collection_opened'
  | 'section_submitted'
  | 'exam_sealed'
  | 'share_claimed'
  | 'ciphertext_received'
  | 'handoff_offered'
  | 'handoff_accepted'
  | 'beacon_observed'
  | 'fallback_approved'
  | 'share_released'
  | 'bad_share_detected'
  | 'key_reconstructed'
  | 'copy_generated'
  | 'attribution_run'
  | 'exam_closed'
  | 'offline_kit_issued'
  | 'copy_confirmed'
  | 'viewer_opened'
  | 'relay_share_received'
  | 'report_issued';

export interface Envelope {
  from_pub: B64;
  nonce: B64;
  ct: B64;
}

export interface Profile {
  id: UUID;
  role: Role;
  display_name: string;
  sign_pub: B64;
  box_pub: B64;
  centre_code: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  telegram_linked: boolean;
}

export interface Timelock {
  mode: TimelockMode;
  drand_chain_hash: string | null;
  drand_round: number | null;
  tlock_ct: string | null;
}

export interface Exam {
  id: UUID;
  title: string;
  status: ExamStatus;
  timelock_mode: TimelockMode;
  threshold_k: number;
  total_n: number;
  release_at: ISO;
  assembler_id: UUID;
  num_questions: number | null;
  merkle_root: Hex | null;
  ciphertext_sha256: Hex | null;
  drand_round: number | null;
  sealed_at: ISO | null;
  closed_at: ISO | null;
  created_at: ISO;
}

export interface RosterEntry {
  profile: Profile;
  role: Role;
  state: {
    submitted?: boolean;
    claimed?: boolean;
    released?: boolean;
    ciphertext_received?: boolean;
    runs?: number;
  };
}

export interface ReleaseStatus {
  k: number;
  n: number;
  beacon_open: boolean;
  beacon_kind: 'time' | 'quorum_override' | null;
  seconds_remaining: number;
  released: { custodian_id: UUID; display_name: string; released_at: ISO }[];
  pending: { custodian_id: UUID; display_name: string }[];
  fallback: { approvals: number; needed: number };
}

export interface ExamDetail {
  exam: Exam;
  roster: RosterEntry[];
  my_role: Role;
  submissions_count: number;
  release: ReleaseStatus;
}

export interface Submission {
  id: UUID;
  setter_id: UUID;
  section_label: string;
  envelope: Envelope;
  created_at: ISO;
}

export interface SealRequest {
  ciphertext_b64: B64;
  ciphertext_sha256: Hex;
  merkle_root: Hex;
  num_questions: number;
  wrapped_shares: { custodian_id: UUID; envelope: Envelope; share_sha256: Hex }[];
  timelock?: {
    mode: TimelockMode;
    drand_chain_hash?: string;
    drand_round?: number;
    tlock_ct?: string;
  };
}

export interface BeaconMessage {
  exam_id: UUID;
  release_at: ISO;
  issued_at: ISO;
  kind: 'time' | 'quorum_override';
  signature: B64;
}

export interface Run {
  exam_id: UUID;
  centre_id: UUID;
  centre_code: string;
  run_no: number;
  status: 'reserved' | 'issued';
  offline: boolean;
  created_at: ISO;
}

export interface CustodyEntry {
  exam_id: UUID;
  seq: number;
  actor_id: UUID | null;
  actor_role: Role | 'system';
  signer: 'actor' | 'server';
  event_type: EventType;
  subject_hash: Hex | null;
  note: string | null;
  client_ts: string;
  nonce: string;
  signature: B64;
  prev_hash: Hex;
  entry_hash: Hex;
  created_at: ISO;
}

export interface Handoff {
  code: string;
  exam_id: UUID;
  from_id: UUID;
  to_id: UUID;
  item_label: string;
  item_hash: Hex;
  status: 'offered' | 'accepted';
  created_at: ISO;
  accepted_at: ISO | null;
}

export interface Observation {
  pos: number;
  qid: string;
  option_order?: OptId[];
}

export interface AttributionResult {
  verdict: 'identified' | 'ambiguous' | 'no_match';
  candidates: {
    centre_id: UUID;
    centre_code: string;
    centre_name: string;
    run_no: number;
    score: number;
    matched: number;
    total: number;
  }[];
  observations_used: number;
}

export interface PaperQuestion {
  id: string;
  section: string;
  text: string;
  options: { id: OptId; text: string }[];
  salt: B64;
}

export interface Paper {
  v: 1;
  exam_id: UUID;
  title: string;
  sections: { label: string }[];
  questions: PaperQuestion[];
}

export interface SetterSection {
  v: 1;
  section_label: string;
  questions: { text: string; options: [string, string, string, string] }[];
}

export interface Commitment {
  exam_id: UUID;
  title: string;
  status: ExamStatus;
  merkle_root: Hex | null;
  ciphertext_sha256: Hex | null;
  sealed_at: ISO | null;
  release_at: ISO;
  closed_at: ISO | null;
  revealed: boolean;
}

export interface CheckQuestionResult {
  status: 'match' | 'no_match' | 'not_revealed';
  qid?: string;
  position?: number;
  leaf_hash?: Hex;
  proof?: { hash: Hex; side: 'L' | 'R' }[];
  root: Hex | null;
  root_verified?: boolean;
}

// ---- Tier 1 extensions ----
export interface MissionData {
  exam: Exam;
  now: ISO;
  seconds_to_t0: number;
  centres: {
    id: UUID;
    centre_code: string;
    display_name: string;
    city: string | null;
    lat: number | null;
    lng: number | null;
    state: 'waiting' | 'ciphertext_ok' | 'offline_kit' | 'unlocked' | 'copy_issued';
    runs: number;
    last_event_at: ISO | null;
  }[];
  custodians: {
    id: UUID;
    display_name: string;
    claimed: boolean;
    released: boolean;
  }[];
  counters: {
    centres_ready: number;
    centres_total: number;
    released: number;
    k: number;
    copies_issued: number;
  };
  feed: CustodyEntry[];
  risk: {
    score: number;
    level: 'low' | 'medium' | 'high';
    reasons: string[];
  };
  chain: {
    valid: boolean;
    length: number;
    head_hash: Hex;
  };
}

export interface OfflineKit {
  exam_id: UUID;
  issued_at: ISO;
  release_at: ISO;
  timelock: Timelock;
  ciphertext_sha256: Hex;
  merkle_root: Hex;
  custodians: {
    custodian_id: UUID;
    display_name: string;
    sign_pub: B64;
    share_sha256: Hex;
  }[];
  runs: {
    run_no: number;
    seed_b64: B64;
    auth_token: string;
  }[];
}

export interface RelayPayload {
  v: 1;
  exam_id: UUID;
  custodian_id: UUID;
  centre_id: UUID;
  share_sha256: Hex;
  envelope: Envelope;
  signature: B64;
}

export interface TokenAttribution {
  centre_id: UUID;
  centre_code: string;
  centre_name: string;
  run_no: number;
  issued_at: ISO;
}

export interface CopyStatus {
  valid: boolean;
  exam_title?: string;
  exam_status?: ExamStatus;
  issued_at?: ISO;
  merkle_root?: Hex | null;
}

export interface SignedReport {
  v: 1;
  exam_id: UUID;
  report_id: UUID;
  evidence_sha256: Hex;
  verdict: 'identified' | 'ambiguous' | 'no_match';
  method: 'ordering' | 'token' | 'manual';
  centre_code: string | null;
  run_no: number | null;
  observations: Observation[];
  candidates: AttributionResult['candidates'];
  chain_head_hash: Hex;
  merkle_root: Hex | null;
  created_at: ISO;
  signer_id: UUID;
  signature: B64;
}

// ---- Tier 2 ----
export interface TelegramLink {
  code: string;
  bot_username: string;
  deep_link: string;
  expires_at: ISO;
}

export interface RouteContract {
  num: number;
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  who: string;
  phase: 'C' | 'X' | 'T';
}
