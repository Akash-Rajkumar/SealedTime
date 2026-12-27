import { z } from 'zod';

export const uuidSchema = z.string().uuid();
export const b64Schema = z.string().min(1);
export const hexSchema = z.string().regex(/^[0-9a-f]+$/i);
export const isoSchema = z.string().min(1);

export const roleSchema = z.enum(['authority', 'setter', 'custodian', 'centre']);
export const examStatusSchema = z.enum(['draft', 'collecting', 'sealed', 'released', 'closed']);
export const timelockModeSchema = z.enum(['beacon', 'drand']);
export const optIdSchema = z.enum(['A', 'B', 'C', 'D']);

export const eventTypeSchema = z.enum([
  'exam_created',
  'collection_opened',
  'section_submitted',
  'exam_sealed',
  'share_claimed',
  'ciphertext_received',
  'handoff_offered',
  'handoff_accepted',
  'beacon_observed',
  'fallback_approved',
  'share_released',
  'bad_share_detected',
  'key_reconstructed',
  'copy_generated',
  'attribution_run',
  'exam_closed',
  'offline_kit_issued',
  'copy_confirmed',
  'viewer_opened',
  'relay_share_received',
  'report_issued',
]);

export const envelopeSchema = z.object({
  from_pub: b64Schema,
  nonce: b64Schema,
  ct: b64Schema,
});

export const profileSchema = z.object({
  id: uuidSchema,
  role: roleSchema,
  display_name: z.string().min(1),
  sign_pub: b64Schema,
  box_pub: b64Schema,
  centre_code: z.string().nullable(),
  city: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  telegram_linked: z.boolean(),
});

export const timelockSchema = z.object({
  mode: timelockModeSchema,
  drand_chain_hash: z.string().nullable(),
  drand_round: z.number().int().nullable(),
  tlock_ct: z.string().nullable(),
});

export const examSchema = z.object({
  id: uuidSchema,
  title: z.string().min(1),
  status: examStatusSchema,
  timelock_mode: timelockModeSchema,
  threshold_k: z.number().int().min(2),
  total_n: z.number().int().min(2),
  release_at: isoSchema,
  assembler_id: uuidSchema,
  num_questions: z.number().int().nullable(),
  merkle_root: hexSchema.nullable(),
  ciphertext_sha256: hexSchema.nullable(),
  drand_round: z.number().int().nullable(),
  sealed_at: isoSchema.nullable(),
  closed_at: isoSchema.nullable(),
  created_at: isoSchema,
});

export const rosterEntrySchema = z.object({
  profile: profileSchema,
  role: roleSchema,
  state: z.object({
    submitted: z.boolean().optional(),
    claimed: z.boolean().optional(),
    released: z.boolean().optional(),
    ciphertext_received: z.boolean().optional(),
    runs: z.number().int().optional(),
  }),
});

export const releaseStatusSchema = z.object({
  k: z.number().int(),
  n: z.number().int(),
  beacon_open: z.boolean(),
  beacon_kind: z.enum(['time', 'quorum_override']).nullable(),
  seconds_remaining: z.number(),
  released: z.array(
    z.object({
      custodian_id: uuidSchema,
      display_name: z.string(),
      released_at: isoSchema,
    })
  ),
  pending: z.array(
    z.object({
      custodian_id: uuidSchema,
      display_name: z.string(),
    })
  ),
  fallback: z.object({
    approvals: z.number().int(),
    needed: z.number().int(),
  }),
});

export const examDetailSchema = z.object({
  exam: examSchema,
  roster: z.array(rosterEntrySchema),
  my_role: roleSchema,
  submissions_count: z.number().int(),
  release: releaseStatusSchema,
});

export const submissionSchema = z.object({
  id: uuidSchema,
  setter_id: uuidSchema,
  section_label: z.string().min(1),
  envelope: envelopeSchema,
  created_at: isoSchema,
});

export const sealRequestSchema = z.object({
  ciphertext_b64: b64Schema,
  ciphertext_sha256: hexSchema,
  merkle_root: hexSchema,
  num_questions: z.number().int().min(1),
  wrapped_shares: z.array(
    z.object({
      custodian_id: uuidSchema,
      envelope: envelopeSchema,
      share_sha256: hexSchema,
    })
  ),
  timelock: z
    .object({
      mode: timelockModeSchema,
      drand_chain_hash: z.string().optional(),
      drand_round: z.number().int().optional(),
      tlock_ct: z.string().optional(),
    })
    .optional(),
});

export const beaconMessageSchema = z.object({
  exam_id: uuidSchema,
  release_at: isoSchema,
  issued_at: isoSchema,
  kind: z.enum(['time', 'quorum_override']),
  signature: b64Schema,
});

export const runSchema = z.object({
  exam_id: uuidSchema,
  centre_id: uuidSchema,
  centre_code: z.string(),
  run_no: z.number().int().min(1),
  status: z.enum(['reserved', 'issued']),
  offline: z.boolean(),
  created_at: isoSchema,
});

export const custodyEntrySchema = z.object({
  exam_id: uuidSchema,
  seq: z.number().int().min(1),
  actor_id: uuidSchema.nullable(),
  actor_role: z.union([roleSchema, z.literal('system')]),
  signer: z.enum(['actor', 'server']),
  event_type: eventTypeSchema,
  subject_hash: hexSchema.nullable(),
  note: z.string().nullable(),
  client_ts: z.string(),
  nonce: z.string(),
  signature: b64Schema,
  prev_hash: hexSchema,
  entry_hash: hexSchema,
  created_at: isoSchema,
});

export const handoffSchema = z.object({
  code: z.string(),
  exam_id: uuidSchema,
  from_id: uuidSchema,
  to_id: uuidSchema,
  item_label: z.string(),
  item_hash: hexSchema,
  status: z.enum(['offered', 'accepted']),
  created_at: isoSchema,
  accepted_at: isoSchema.nullable(),
});

export const observationSchema = z.object({
  pos: z.number().int().min(1),
  qid: z.string().min(1),
  option_order: z.array(optIdSchema).length(4).optional(),
});

export const attributionCandidateSchema = z.object({
  centre_id: uuidSchema,
  centre_code: z.string(),
  centre_name: z.string(),
  run_no: z.number().int(),
  score: z.number(),
  matched: z.number().int(),
  total: z.number().int(),
});

export const attributionResultSchema = z.object({
  verdict: z.enum(['identified', 'ambiguous', 'no_match']),
  candidates: z.array(attributionCandidateSchema),
  observations_used: z.number().int(),
});

export const paperQuestionSchema = z.object({
  id: z.string().min(1),
  section: z.string().min(1),
  text: z.string().min(1),
  options: z.array(z.object({ id: optIdSchema, text: z.string() })).length(4),
  salt: b64Schema,
});

export const paperSchema = z.object({
  v: z.literal(1),
  exam_id: uuidSchema,
  title: z.string().min(1),
  sections: z.array(z.object({ label: z.string().min(1) })),
  questions: z.array(paperQuestionSchema),
});

export const setterSectionSchema = z.object({
  v: z.literal(1),
  section_label: z.string().min(1),
  questions: z.array(
    z.object({
      text: z.string().min(1),
      options: z.tuple([z.string(), z.string(), z.string(), z.string()]),
    })
  ),
});

export const commitmentSchema = z.object({
  exam_id: uuidSchema,
  title: z.string(),
  status: examStatusSchema,
  merkle_root: hexSchema.nullable(),
  ciphertext_sha256: hexSchema.nullable(),
  sealed_at: isoSchema.nullable(),
  release_at: isoSchema,
  closed_at: isoSchema.nullable(),
  revealed: z.boolean(),
});

export const checkQuestionResultSchema = z.object({
  status: z.enum(['match', 'no_match', 'not_revealed']),
  qid: z.string().optional(),
  position: z.number().int().optional(),
  leaf_hash: hexSchema.optional(),
  proof: z.array(z.object({ hash: hexSchema, side: z.enum(['L', 'R']) })).optional(),
  root: hexSchema.nullable(),
  root_verified: z.boolean().optional(),
});

export const missionDataSchema = z.object({
  exam: examSchema,
  now: isoSchema,
  seconds_to_t0: z.number(),
  centres: z.array(
    z.object({
      id: uuidSchema,
      centre_code: z.string(),
      display_name: z.string(),
      city: z.string().nullable(),
      lat: z.number().nullable(),
      lng: z.number().nullable(),
      state: z.enum(['waiting', 'ciphertext_ok', 'offline_kit', 'unlocked', 'copy_issued']),
      runs: z.number().int(),
      last_event_at: isoSchema.nullable(),
    })
  ),
  custodians: z.array(
    z.object({
      id: uuidSchema,
      display_name: z.string(),
      claimed: z.boolean(),
      released: z.boolean(),
    })
  ),
  counters: z.object({
    centres_ready: z.number().int(),
    centres_total: z.number().int(),
    released: z.number().int(),
    k: z.number().int(),
    copies_issued: z.number().int(),
  }),
  feed: z.array(custodyEntrySchema),
  risk: z.object({
    score: z.number().min(0).max(100),
    level: z.enum(['low', 'medium', 'high']),
    reasons: z.array(z.string()),
  }),
  chain: z.object({
    valid: z.boolean(),
    length: z.number().int(),
    head_hash: hexSchema,
  }),
});

export const offlineKitSchema = z.object({
  exam_id: uuidSchema,
  issued_at: isoSchema,
  release_at: isoSchema,
  timelock: timelockSchema,
  ciphertext_sha256: hexSchema,
  merkle_root: hexSchema,
  custodians: z.array(
    z.object({
      custodian_id: uuidSchema,
      display_name: z.string(),
      sign_pub: b64Schema,
      share_sha256: hexSchema,
    })
  ),
  runs: z.array(
    z.object({
      run_no: z.number().int(),
      seed_b64: b64Schema,
      auth_token: z.string(),
    })
  ),
});

export const relayPayloadSchema = z.object({
  v: z.literal(1),
  exam_id: uuidSchema,
  custodian_id: uuidSchema,
  centre_id: uuidSchema,
  share_sha256: hexSchema,
  envelope: envelopeSchema,
  signature: b64Schema,
});

export const tokenAttributionSchema = z.object({
  centre_id: uuidSchema,
  centre_code: z.string(),
  centre_name: z.string(),
  run_no: z.number().int(),
  issued_at: isoSchema,
});

export const copyStatusSchema = z.object({
  valid: z.boolean(),
  exam_title: z.string().optional(),
  exam_status: examStatusSchema.optional(),
  issued_at: isoSchema.optional(),
  merkle_root: hexSchema.nullable().optional(),
});

export const signedReportSchema = z.object({
  v: z.literal(1),
  exam_id: uuidSchema,
  report_id: uuidSchema,
  evidence_sha256: hexSchema,
  verdict: z.enum(['identified', 'ambiguous', 'no_match']),
  method: z.enum(['ordering', 'token', 'manual']),
  centre_code: z.string().nullable(),
  run_no: z.number().int().nullable(),
  observations: z.array(observationSchema),
  candidates: z.array(attributionCandidateSchema),
  chain_head_hash: hexSchema,
  merkle_root: hexSchema.nullable(),
  created_at: isoSchema,
  signer_id: uuidSchema,
  signature: b64Schema,
});

export const telegramLinkSchema = z.object({
  code: z.string(),
  bot_username: z.string(),
  deep_link: z.string(),
  expires_at: isoSchema,
});

// ---- Request body schemas per §8.1 ----
export const enrollRequestSchema = z.object({
  role: roleSchema,
  display_name: z.string().min(1),
  sign_pub: b64Schema,
  box_pub: b64Schema,
  centre_code: z.string().min(1).optional(),
  city: z.string().min(1).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  invite_code: z.string().optional(),
});

export const createExamRequestSchema = z.object({
  title: z.string().min(1),
  threshold_k: z.number().int().min(2).max(5),
  total_n: z.number().int().min(2).max(5),
  release_at: isoSchema,
  timelock_mode: timelockModeSchema.optional(),
  setter_ids: z.array(uuidSchema),
  custodian_ids: z.array(uuidSchema),
  centre_ids: z.array(uuidSchema),
});

export const submitSectionRequestSchema = z.object({
  section_label: z.string().min(1),
  envelope: envelopeSchema,
});

export const fallbackApprovalRequestSchema = z.object({
  signature: b64Schema,
});

export const releaseRequestSchema = z.object({
  share_sha256: hexSchema,
  envelopes: z.array(
    z.object({
      recipient_id: uuidSchema,
      envelope: envelopeSchema,
    })
  ),
  signature: b64Schema,
});

export const custodyAppendRequestSchema = z.object({
  event_type: eventTypeSchema,
  subject_hash: hexSchema.optional(),
  note: z.string().optional(),
  client_ts: z.string().min(1),
  nonce: z.string().min(1),
  signature: b64Schema,
});

export const handoffCreateRequestSchema = z.object({
  to_id: uuidSchema,
  item_label: z.string().min(1),
  item_hash: hexSchema,
});

export const handoffAcceptRequestSchema = z.object({
  client_ts: z.string().min(1),
  nonce: z.string().min(1),
  signature: b64Schema,
});

export const attributeRequestSchema = z.object({
  observations: z.array(observationSchema).min(3),
});

export const closeExamRequestSchema = z.object({
  reveal: paperSchema,
});

export const checkQuestionRequestSchema = z.object({
  text: z.string().min(1),
});

export const demoTamperRequestSchema = z.object({
  seq: z.number().int().min(1),
  field: z.enum(['note', 'event_type']),
  value: z.string().min(1),
});

export const demoSetReleaseInRequestSchema = z.object({
  seconds: z.number().int().min(0),
});

export const confirmRunsRequestSchema = z.object({
  run_nos: z.array(z.number().int().min(1)),
});

export const attributeTokenRequestSchema = z.object({
  token: z.string().min(1),
});

// ---- Response data schemas per §8.1 ----
export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  time: isoSchema,
});

export const systemKeysResponseSchema = z.object({
  beacon_pub: b64Schema,
  log_pub: b64Schema,
});

export const submissionIdResponseSchema = z.object({ id: uuidSchema });

export const ciphertextResponseSchema = z.object({
  ciphertext_b64: b64Schema,
  ciphertext_sha256: hexSchema,
  merkle_root: hexSchema,
  num_questions: z.number().int(),
  timelock: timelockSchema,
});

export const myShareResponseSchema = z.object({
  envelope: envelopeSchema,
  share_sha256: hexSchema,
  claimed_at: isoSchema.nullable(),
});

export const claimShareResponseSchema = z.object({
  claimed_at: isoSchema,
});

export const fallbackApprovalsResponseSchema = z.object({
  approvals: z.number().int(),
  needed: z.number().int(),
});

export const releaseCountResponseSchema = z.object({
  released_count: z.number().int(),
  k: z.number().int(),
});

export const releasesMineResponseSchema = z.object({
  k: z.number().int(),
  released_count: z.number().int(),
  items: z.array(
    z.object({
      custodian_id: uuidSchema,
      envelope: envelopeSchema,
      share_sha256: hexSchema,
    })
  ),
});

export const createRunResponseSchema = z.object({
  run_no: z.number().int(),
  seed_b64: b64Schema,
  auth_token: z.string(),
  created_at: isoSchema,
});

export const custodyListResponseSchema = z.object({
  entries: z.array(custodyEntrySchema),
  head_hash: hexSchema,
});

export const custodyVerifyResponseSchema = z.object({
  valid: z.boolean(),
  length: z.number().int(),
  head_hash: hexSchema,
  broken_at_seq: z.number().int().optional(),
  reason: z.string().optional(),
});

export const handoffCreateResponseSchema = z.object({
  code: z.string(),
  qr_payload: z.string(),
});

export const handoffAcceptResponseSchema = z.object({
  entry: custodyEntrySchema,
});

export const demoTamperResponseSchema = z.object({
  tampered: z.literal(true),
  seq: z.number().int().min(1),
});

export const demoRestoreResponseSchema = z.object({
  restored: z.literal(true),
});

export const confirmRunsResponseSchema = z.object({
  confirmed: z.array(z.number().int()),
});

export const telegramUnlinkResponseSchema = z.object({
  unlinked: z.literal(true),
});

export const alertTestResponseSchema = z.object({
  sent: z.number().int(),
  dry_run: z.boolean(),
});
