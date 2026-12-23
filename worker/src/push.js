// Web Push from scratch on WebCrypto: VAPID (RFC 8292) + aes128gcm (RFC 8291/8188).
const enc = new TextEncoder();

export const b64u = (buf) => {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};

export async function newVapidKeys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return {
    publicKey: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)),
    jwk: await crypto.subtle.exportKey('jwk', pair.privateKey),
  };
}

async function hkdf(salt, ikm, info, length) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

export async function encrypt(payload, p256dh, auth) {
  const uaPublic = unb64u(p256dh);
  const ua = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const mine = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: ua }, mine.privateKey, 256));
  const ikm = await hkdf(unb64u(auth), shared, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(enc.encode(payload), new Uint8Array([2]))));
  return concat(salt, new Uint8Array([0, 0, 16, 0, asPublic.length]), asPublic, body);
}

/** One sender per request: signs one token per push service and reuses it. */
export function makeSender(vapid, subject, fetcher = fetch) {
  const tokens = new Map();
  let signer;
  const tokenFor = (aud) => {
    if (!tokens.has(aud)) {
      tokens.set(aud, (async () => {
        signer ??= crypto.subtle.importKey('jwk', vapid.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
        const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
        const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
        const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await signer, enc.encode(`${head}.${claims}`));
        return `${head}.${claims}.${b64u(sig)}`;
      })());
    }
    return tokens.get(aud);
  };
  return async (sub, message) => {
    const body = await encrypt(JSON.stringify(message), sub.p256dh, sub.auth);
    const res = await fetcher(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${await tokenFor(new URL(sub.endpoint).origin)}, k=${vapid.publicKey}`,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '43200',
        Urgency: 'normal',
      },
      body,
    });
    return res.status;
  };
}
