import type {
  CustodyEntry,
  Envelope,
  Observation,
  OptId,
  Paper,
  PaperQuestion,
} from '@sealedtime/contracts';
import { NotImplemented } from './errors.js';

export * from './errors.js';
export * from './relay.js';
export * from './timelock.js';

// keys / hashing
export function generateIdentity(): {
  sign_pub: string;
  sign_sk: string;
  box_pub: string;
  box_sk: string;
} {
  throw new NotImplemented('generateIdentity');
}

export async function sha256Hex(_data: Uint8Array | string): Promise<string> {
  throw new NotImplemented('sha256Hex');
}

export async function hmacSha256(
  _key: Uint8Array,
  _msg: Uint8Array | string
): Promise<Uint8Array> {
  throw new NotImplemented('hmacSha256');
}

// envelope
export function sealEnvelope(_recipientBoxPubB64: string, _plaintext: Uint8Array): Envelope {
  throw new NotImplemented('sealEnvelope');
}

export function sealEnvelopeAs(
  _senderBoxSkB64: string,
  _senderBoxPubB64: string,
  _recipientBoxPubB64: string,
  _plaintext: Uint8Array
): Envelope {
  throw new NotImplemented('sealEnvelopeAs');
}

export function openEnvelope(_env: Envelope, _mySecretBoxKeyB64: string): Uint8Array {
  throw new NotImplemented('openEnvelope');
}

// paper
export async function encryptPaper(
  _paper: Paper,
  _examId: string
): Promise<{ key: Uint8Array; ciphertextB64: string; ciphertextSha256: string }> {
  throw new NotImplemented('encryptPaper');
}

export async function encryptPaperWithKey(
  _paper: Paper,
  _examId: string,
  _key: Uint8Array
): Promise<{ ciphertextB64: string; ciphertextSha256: string }> {
  throw new NotImplemented('encryptPaperWithKey');
}

export async function decryptPaper(
  _ciphertextB64: string,
  _key: Uint8Array,
  _examId: string
): Promise<Paper> {
  throw new NotImplemented('decryptPaper');
}

// shamir
export async function splitKey(
  _key: Uint8Array,
  _n: number,
  _k: number
): Promise<Uint8Array[]> {
  throw new NotImplemented('splitKey');
}

export async function combineShares(_shares: Uint8Array[]): Promise<Uint8Array> {
  throw new NotImplemented('combineShares');
}

// merkle
export async function leafHash(_q: PaperQuestion): Promise<string> {
  throw new NotImplemented('leafHash');
}

export async function buildMerkle(
  _paper: Paper
): Promise<{ root: string; leaves: string[] }> {
  throw new NotImplemented('buildMerkle');
}

export async function merkleProof(
  _leaves: string[],
  _index: number
): Promise<{ hash: string; side: 'L' | 'R' }[]> {
  throw new NotImplemented('merkleProof');
}

export async function verifyProof(
  _leaf: string,
  _proof: { hash: string; side: 'L' | 'R' }[],
  _root: string
): Promise<boolean> {
  throw new NotImplemented('verifyProof');
}

// signing
export function sign(_messageUtf8: string, _signSkB64: string): string {
  throw new NotImplemented('sign');
}

export function verify(_messageUtf8: string, _sigB64: string, _signPubB64: string): boolean {
  throw new NotImplemented('verify');
}

export const msg = {
  custody: (..._args: unknown[]): string => {
    throw new NotImplemented('msg.custody');
  },
  beacon: (..._args: unknown[]): string => {
    throw new NotImplemented('msg.beacon');
  },
  release: (..._args: unknown[]): string => {
    throw new NotImplemented('msg.release');
  },
  fallback: (..._args: unknown[]): string => {
    throw new NotImplemented('msg.fallback');
  },
  handoff: (..._args: unknown[]): string => {
    throw new NotImplemented('msg.handoff');
  },
  relay: (..._args: unknown[]): string => {
    throw new NotImplemented('msg.relay');
  },
  report: (..._args: unknown[]): string => {
    throw new NotImplemented('msg.report');
  },
};

// custody chain
export async function entryHash(_entry: CustodyEntry): Promise<string> {
  throw new NotImplemented('entryHash');
}

export async function verifyChain(
  _entries: CustodyEntry[]
): Promise<{ valid: boolean; brokenAtSeq?: number; reason?: string }> {
  throw new NotImplemented('verifyChain');
}

// fingerprint
export async function deriveSeed(
  _fpMaster: Uint8Array,
  _examId: string,
  _centreCode: string,
  _runNo: number
): Promise<Uint8Array> {
  throw new NotImplemented('deriveSeed');
}

export async function fingerprint(
  _seed: Uint8Array,
  _paper: Paper
): Promise<{ question_order: string[]; option_orders: Record<string, OptId[]> }> {
  throw new NotImplemented('fingerprint');
}

export function scoreObservations(
  _candidate: { question_order: string[]; option_orders: Record<string, OptId[]> },
  _observations: Observation[]
): { score: number; matched: number; total: number } {
  throw new NotImplemented('scoreObservations');
}

// hygiene
export function wipe(..._arrays: Uint8Array[]): void {
  throw new NotImplemented('wipe');
}
