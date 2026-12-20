import type { ApiResponse, ErrorCode } from './errors.js';
import type {
  AttributionResult,
  BeaconMessage,
  CheckQuestionResult,
  Commitment,
  CopyStatus,
  CustodyEntry,
  Envelope,
  Exam,
  ExamDetail,
  Handoff,
  MissionData,
  Observation,
  OfflineKit,
  Paper,
  Profile,
  ReleaseStatus,
  Role,
  Run,
  SealRequest,
  Submission,
  TelegramLink,
  Timelock,
  TimelockMode,
  TokenAttribution,
} from './types.js';

export class ApiClientError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  getToken?: () => string | null | Promise<string | null>;
  fetchImpl?: typeof fetch;
}

export class SealedTimeClient {
  private readonly baseUrl: string;
  private readonly getToken?: () => string | null | Promise<string | null>;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: ApiClientOptions) {
    this.baseUrl = opts.baseUrl.replace(/\/+$/, '');
    this.getToken = opts.getToken;
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = this.getToken ? await this.getToken() : null;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const json = (await res.json()) as ApiResponse<T>;
    if (!json.ok) {
      throw new ApiClientError(json.error.code, json.error.message, res.status, json.error.details);
    }
    return json.data;
  }

  // 1
  health() {
    return this.request<{ status: 'ok'; time: string }>('GET', '/health');
  }
  // 2
  systemKeys() {
    return this.request<{ beacon_pub: string; log_pub: string }>('GET', '/system/keys');
  }
  // 3
  enroll(body: {
    role: Role;
    display_name: string;
    sign_pub: string;
    box_pub: string;
    centre_code?: string;
    city?: string;
    lat?: number;
    lng?: number;
    invite_code?: string;
  }) {
    return this.request<Profile>('POST', '/enroll', body);
  }
  // 4
  me() {
    return this.request<Profile>('GET', '/me');
  }
  // 5
  participants(role?: Role) {
    const q = role ? `?role=${encodeURIComponent(role)}` : '';
    return this.request<Profile[]>('GET', `/participants${q}`);
  }
  // 6
  createExam(body: {
    title: string;
    threshold_k: number;
    total_n: number;
    release_at: string;
    timelock_mode?: TimelockMode;
    setter_ids: string[];
    custodian_ids: string[];
    centre_ids: string[];
  }) {
    return this.request<Exam>('POST', '/exams', body);
  }
  // 7
  listExams() {
    return this.request<Exam[]>('GET', '/exams');
  }
  // 8
  getExam(id: string) {
    return this.request<ExamDetail>('GET', `/exams/${id}`);
  }
  // 9
  openCollection(id: string) {
    return this.request<Exam>('POST', `/exams/${id}/open-collection`);
  }
  // 10
  submitSection(id: string, body: { section_label: string; envelope: Envelope }) {
    return this.request<{ id: string }>('POST', `/exams/${id}/submissions`, body);
  }
  // 11
  listSubmissions(id: string) {
    return this.request<Submission[]>('GET', `/exams/${id}/submissions`);
  }
  // 12
  sealExam(id: string, body: SealRequest) {
    return this.request<Exam>('POST', `/exams/${id}/seal`, body);
  }
  // 13
  getCiphertext(id: string) {
    return this.request<{
      ciphertext_b64: string;
      ciphertext_sha256: string;
      merkle_root: string;
      num_questions: number;
      timelock: Timelock;
    }>('GET', `/exams/${id}/ciphertext`);
  }
  // 14
  getMyShare(id: string) {
    return this.request<{ envelope: Envelope; share_sha256: string; claimed_at: string | null }>(
      'GET',
      `/exams/${id}/my-share`
    );
  }
  // 15
  claimMyShare(id: string) {
    return this.request<{ claimed_at: string }>('POST', `/exams/${id}/my-share/claim`);
  }
  // 16
  getBeacon(id: string) {
    return this.request<BeaconMessage>('GET', `/beacon/exams/${id}`);
  }
  // 17
  approveFallback(id: string, body: { signature: string }) {
    return this.request<{ approvals: number; needed: number }>(
      'POST',
      `/exams/${id}/fallback/approvals`,
      body
    );
  }
  // 18
  releaseShare(
    id: string,
    body: {
      share_sha256: string;
      envelopes: { recipient_id: string; envelope: Envelope }[];
      signature: string;
    }
  ) {
    return this.request<{ released_count: number; k: number }>('POST', `/exams/${id}/releases`, body);
  }
  // 19
  getMyReleases(id: string) {
    return this.request<{
      k: number;
      released_count: number;
      items: { custodian_id: string; envelope: Envelope; share_sha256: string }[];
    }>('GET', `/exams/${id}/releases/mine`);
  }
  // 20
  getReleaseStatus(id: string) {
    return this.request<ReleaseStatus>('GET', `/exams/${id}/release-status`);
  }
  // 21
  createRun(id: string) {
    return this.request<{ run_no: number; seed_b64: string; auth_token: string; created_at: string }>(
      'POST',
      `/exams/${id}/runs`
    );
  }
  // 22
  listRuns(id: string) {
    return this.request<Run[]>('GET', `/exams/${id}/runs`);
  }
  // 23
  listCustody(id: string) {
    return this.request<{ entries: CustodyEntry[]; head_hash: string }>('GET', `/exams/${id}/custody`);
  }
  // 24
  appendCustody(
    id: string,
    body: {
      event_type: CustodyEntry['event_type'];
      subject_hash?: string;
      note?: string;
      client_ts: string;
      nonce: string;
      signature: string;
    }
  ) {
    return this.request<CustodyEntry>('POST', `/exams/${id}/custody`, body);
  }
  // 25
  verifyCustody(id: string) {
    return this.request<{
      valid: boolean;
      length: number;
      head_hash: string;
      broken_at_seq?: number;
      reason?: string;
    }>('GET', `/exams/${id}/custody/verify`);
  }
  // 26
  createHandoff(id: string, body: { to_id: string; item_label: string; item_hash: string }) {
    return this.request<{ code: string; qr_payload: string }>('POST', `/exams/${id}/handoffs`, body);
  }
  // 27
  getHandoff(code: string) {
    return this.request<Handoff>('GET', `/handoffs/${code}`);
  }
  // 28
  acceptHandoff(code: string, body: { client_ts: string; nonce: string; signature: string }) {
    return this.request<{ entry: CustodyEntry }>('POST', `/handoffs/${code}/accept`, body);
  }
  // 29
  attribute(id: string, body: { observations: Observation[] }) {
    return this.request<AttributionResult>('POST', `/exams/${id}/attribute`, body);
  }
  // 30
  closeExam(id: string, body: { reveal: Paper }) {
    return this.request<Exam>('POST', `/exams/${id}/close`, body);
  }
  // 31
  getPublicCommitment(id: string) {
    return this.request<Commitment>('GET', `/public/exams/${id}/commitment`);
  }
  // 32
  getPublicReveal(id: string) {
    return this.request<Paper>('GET', `/public/exams/${id}/reveal`);
  }
  // 33
  checkQuestion(id: string, body: { text: string }) {
    return this.request<CheckQuestionResult>('POST', `/public/exams/${id}/check-question`, body);
  }
  // 34 (UNRESOLVED SPEC: §8.1 route #34 truncated in docs/MASTER_PROMPT.md)
  demoTamper(id: string, body: unknown) {
    return this.request<unknown>('POST', `/demo/exams/${id}/tamper`, body);
  }
  // 35
  demoRestore(id: string) {
    return this.request<{ restored: true }>('POST', `/demo/exams/${id}/restore`);
  }
  // 36
  demoSetReleaseIn(id: string, body: { seconds: number }) {
    return this.request<Exam>('POST', `/demo/exams/${id}/set-release-in`, body);
  }
  // 37
  getMission(id: string) {
    return this.request<MissionData>('GET', `/exams/${id}/mission`);
  }
  // 38
  getOfflineKit(id: string) {
    return this.request<OfflineKit>('POST', `/exams/${id}/offline-kit`);
  }
  // 39
  confirmRuns(id: string, body: { run_nos: number[] }) {
    return this.request<{ confirmed: number[] }>('POST', `/exams/${id}/runs/confirm`, body);
  }
  // 40
  attributeToken(id: string, body: { token: string }) {
    return this.request<TokenAttribution>('POST', `/exams/${id}/attribute-token`, body);
  }
  // 41
  getPublicCopyStatus(token: string) {
    return this.request<CopyStatus>('GET', `/public/copies/${token}`);
  }
  // 42
  linkTelegram() {
    return this.request<TelegramLink>('POST', '/me/telegram/link');
  }
  // 43
  unlinkTelegram() {
    return this.request<{ unlinked: true }>('DELETE', '/me/telegram');
  }
  // 44
  alertTest(id: string) {
    return this.request<{ sent: number; dry_run: boolean }>('POST', `/demo/exams/${id}/alert-test`);
  }
}
