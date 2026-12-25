// Browser implementation of the existing NSAE0001 private-demo stream envelope.
// Payloads here are synthetic session objects, not restorable incident ZIPs.
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const LIMIT = 12 * 1024 * 1024;
export function base64(bytes) {
  let result = '';
  for (let offset = 0; offset < bytes.length; offset += 8192)
    result += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  return btoa(result);
}
export function unbase64(value) {
  if (typeof value !== 'string' || value.length > LIMIT * 2 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) throw Error('Invalid encrypted data');
  const bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0));
  if (base64(bytes) !== value) throw Error('Invalid encoding');
  return bytes;
}
export function secret() { return base64(crypto.getRandomValues(new Uint8Array(32))); }
export async function digest(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('');
}
function concat(...values) {
  const result = new Uint8Array(values.reduce((sum, v) => sum + v.length, 0));
  let offset = 0;
  for (const value of values) { result.set(value, offset); offset += value.length; }
  return result;
}
async function keyFor(password, header) {
  if (typeof password !== 'string' || !/^[\x21-\x7e]{12,256}$/.test(password)) throw Error('Invalid recovery secret');
  const source = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: header.slice(16, 32), iterations: 600000 },
    source, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
function record(header, kind, sequence, length) {
  const prefix = new Uint8Array(13);
  const data = new DataView(prefix.buffer);
  prefix[0] = kind; data.setBigUint64(1, BigInt(sequence)); data.setUint32(9, length);
  const nonce = new Uint8Array(12);
  nonce.set(header.slice(32, 36)); new DataView(nonce.buffer).setBigUint64(4, BigInt(sequence));
  return { prefix, algorithm: { name: 'AES-GCM', iv: nonce, additionalData: concat(header, prefix), tagLength: 128 } };
}
export async function seal(value, password) {
  const plain = encoder.encode(JSON.stringify(value));
  if (plain.length > LIMIT) throw Error('Selected item is too large');
  const header = new Uint8Array(36);
  header.set(encoder.encode('NSAE0001'));
  header.set([1, 1, 1, 16], 8);
  new DataView(header.buffer).setUint32(12, 600000);
  header.set(crypto.getRandomValues(new Uint8Array(20)), 16);
  const key = await keyFor(password, header);
  const parts = [header];
  let sequence = 0;
  try {
    for (let offset = 0; offset < plain.length; offset += 65536) {
      const bytes = plain.subarray(offset, offset + 65536);
      const r = record(header, 0, sequence++, bytes.length);
      parts.push(r.prefix, new Uint8Array(await crypto.subtle.encrypt(r.algorithm, key, bytes)));
    }
    const final = record(header, 1, sequence, 0);
    parts.push(final.prefix, new Uint8Array(await crypto.subtle.encrypt(final.algorithm, key, new Uint8Array())));
    return concat(...parts);
  } finally { plain.fill(0); }
}
export async function open(bytes, password, expected) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 65 || bytes.length > LIMIT + 10000) throw Error('Invalid saved item');
  const header = bytes.slice(0, 36);
  if (decoder.decode(header.slice(0, 8)) !== 'NSAE0001' || header[8] !== 1 || header[9] !== 1
      || header[10] !== 1 || header[11] !== 16 || new DataView(header.buffer).getUint32(12) !== 600000)
    throw Error('Unsupported saved format');
  const key = await keyFor(password, header);
  const parts = [];
  let offset = 36, sequence = 0, total = 0, complete = false;
  try {
    while (offset < bytes.length) {
      if (offset + 29 > bytes.length) throw Error('Incomplete saved item');
      const p = bytes.slice(offset, offset + 13), view = new DataView(p.buffer);
      const kind = p[0], length = view.getUint32(9);
      if (view.getBigUint64(1) !== BigInt(sequence) || (kind !== 0 && kind !== 1)
          || (kind === 0 && (length === 0 || length > 65536)) || (kind === 1 && length !== 0)
          || offset + 29 + length > bytes.length || total + length > LIMIT) throw Error('Invalid saved sequence');
      const r = record(header, kind, sequence++, length);
      const plain = new Uint8Array(await crypto.subtle.decrypt(r.algorithm, key, bytes.slice(offset + 13, offset + 29 + length)));
      offset += 29 + length;
      if (kind === 1) { if (offset !== bytes.length) throw Error('Unexpected trailing data'); complete = true; break; }
      parts.push(plain); total += plain.length;
    }
    if (!complete) throw Error('Incomplete saved item');
    const joined = concat(...parts);
    let value;
    try { value = JSON.parse(decoder.decode(joined)); } finally { joined.fill(0); }
    if (!value || value.version !== 1 || !expected || value.session_id !== expected.session_id
        || value.object_id !== expected.object_id || value.kind !== expected.kind) throw Error('Saved item belongs to a different request');
    return value;
  } finally { for (const part of parts) part.fill(0); }
}
