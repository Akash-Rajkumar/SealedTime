import type { RelayPayload } from '@sealedtime/contracts';
import { NotImplemented } from './errors.js';

export function encodeRelay(_p: RelayPayload): string {
  throw new NotImplemented('encodeRelay');
}

export function decodeRelay(_text: string): RelayPayload {
  throw new NotImplemented('decodeRelay');
}
