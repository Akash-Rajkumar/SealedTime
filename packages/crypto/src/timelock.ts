import { NotImplemented } from './errors.js';

export function xorKeyParts(_a: Uint8Array, _b: Uint8Array): Uint8Array {
  throw new NotImplemented('xorKeyParts');
}

export async function roundForTime(_unixMs: number): Promise<{ round: number; chain_hash: string }> {
  throw new NotImplemented('roundForTime');
}

export async function tlockEncryptKeyPart(_kb: Uint8Array, _round: number): Promise<string> {
  throw new NotImplemented('tlockEncryptKeyPart');
}

export async function tlockDecryptKeyPart(
  _tlockCt: string,
  _opts?: Record<string, unknown>
): Promise<Uint8Array> {
  throw new NotImplemented('tlockDecryptKeyPart');
}
