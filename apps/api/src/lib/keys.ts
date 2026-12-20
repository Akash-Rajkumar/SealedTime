import nacl from 'tweetnacl';
import { AppError } from '../middleware/error.js';
import { env } from './env.js';

export interface SystemPublicKeys {
  beacon_pub: string;
  log_pub: string;
}

function publicKeyFromSecretB64(secretB64: string, label: string): string {
  if (!secretB64) {
    throw new AppError('INTERNAL', `${label} is not configured`);
  }
  const secretBytes = Buffer.from(secretB64, 'base64');
  if (secretBytes.length !== nacl.sign.secretKeyLength) {
    throw new AppError('INTERNAL', `${label} has invalid key length`);
  }
  const kp = nacl.sign.keyPair.fromSecretKey(new Uint8Array(secretBytes));
  return Buffer.from(kp.publicKey).toString('base64');
}

export function getSystemPublicKeys(
  beaconSecretB64: string = env.BEACON_SECRET_KEY_B64,
  logSecretB64: string = env.LOG_SECRET_KEY_B64
): SystemPublicKeys {
  return {
    beacon_pub: publicKeyFromSecretB64(beaconSecretB64, 'BEACON_SECRET_KEY_B64'),
    log_pub: publicKeyFromSecretB64(logSecretB64, 'LOG_SECRET_KEY_B64'),
  };
}
