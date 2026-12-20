import nacl from 'tweetnacl';
import util from 'tweetnacl-util';

const beacon = nacl.sign.keyPair();
const log = nacl.sign.keyPair();

console.log(`BEACON_SECRET_KEY_B64=${util.encodeBase64(beacon.secretKey)}`);
console.log(`VITE_BEACON_PUB_B64=${util.encodeBase64(beacon.publicKey)}`);
console.log(`LOG_SECRET_KEY_B64=${util.encodeBase64(log.secretKey)}`);
console.log(`LOG_PUB_B64=${util.encodeBase64(log.publicKey)}`);
