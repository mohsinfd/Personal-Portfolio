import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { startServer } from '../../sandbox/station-support/server.mjs';
import { seal, open, secret, digest, base64 } from '../../sandbox/station-support/transport.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const directory = path.join(root, '.local', 'station-support-test-' + randomUUID());
let checks = 0;
const check = (value, label) => { assert.ok(value, label); checks++; };
async function rejects(action, label) { await assert.rejects(action, label); checks++; }
const password = secret();
const value = { version: 1, session_id: randomUUID(), object_id: randomUUID(), kind: 'private',
  station: 'SYNTHETIC PRIVATE STATION', note: 'काल्पनिक जानकारी ' + 'x'.repeat(130000) };
const envelope = await seal(value, password);
check((await open(envelope, password, value)).note === value.note, 'multi-record Hindi roundtrip');
for (const offset of [0, 7, 8, 9, 10, 11, 12, 16, 31, 32, 35, 36, 37, 45, 49, envelope.length - 1]) {
  const changed = envelope.slice(); changed[offset] ^= 1;
  await rejects(() => open(changed, password, value), 'tampered envelope denied');
}
for (const length of [0, 35, 36, 48, 64, envelope.length - 29, envelope.length - 1])
  await rejects(() => open(envelope.slice(0, length), password, value), 'truncation denied');
await rejects(() => open(envelope, secret(), value), 'wrong secret denied');
await rejects(() => open(envelope, password, {...value, session_id: randomUUID()}), 'wrong session denied');
await rejects(() => open(envelope, password, {...value, object_id: randomUUID()}), 'wrong object denied');
await rejects(() => open(envelope, password, {...value, kind: 'shared'}), 'wrong purpose denied');
await rejects(() => open(new Uint8Array([...envelope, 0]), password, value), 'trailing data denied');

let now = Date.now(), service = await startServer({ directory, port: 0, clock: () => now });
let origin = `http://localhost:${service.port}`;
async function request(route, { method = 'GET', token, data, status = 200, headers = {} } = {}) {
  const response = await fetch(origin + route, { method, headers: {
    ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(data ? {'Content-Type':'application/json'} : {}), ...headers }, body: data ? JSON.stringify(data) : undefined });
  assert.equal(response.status, status, route + ' status'); checks++;
  return response.json();
}
const post = (route, token, data, status = 200) => request(route, { method: 'POST', token, data, status });
async function put(session, kind, content, itemPassword) {
  const object = { version: 1, session_id: session.session_id, object_id: randomUUID(), kind, ...content };
  const bytes = await seal(object, itemPassword);
  const body = { object_id: object.object_id, kind, data: base64(bytes), sha256: await digest(bytes) };
  const receipt = await post(`/api/sessions/${session.session_id}/objects`, session.owner_token, body);
  check(receipt.bytes === bytes.length && receipt.sha256 === body.sha256, 'receipt binds exact persisted bytes');
  return { object, body, receipt };
}
try {
  await request('/health');
  await request('/health', { headers: { Origin: 'https://untrusted.invalid' }, status: 403 });
  const createBody = {synthetic_only:true, check_in_minutes:30, request_id:randomUUID()};
  await post('/api/sessions', null, {...createBody, synthetic_only:false}, 400);
  await post('/api/sessions', null, {...createBody, unexpected:'field'}, 400);
  const session = await post('/api/sessions', null, createBody), url = `/api/sessions/${session.session_id}`;
  await post('/api/sessions', null, createBody, 409);
  const privateItem = await put(session, 'private', { station:value.station, note:'PRIVATE SYNTHETIC NOTE' }, password);
  const sharedSecret = secret();
  const sharedItem = await put(session, 'shared', { station:'', note:'SELECTED SYNTHETIC NOTE' }, sharedSecret);
  await post(url + '/objects', session.owner_token, privateItem.body);
  await post(url + '/objects', session.owner_token, {...privateItem.body, kind:'shared'}, 409);
  await post(url + '/objects', session.owner_token, {...privateItem.body, sha256:'0'.repeat(64)}, 400);
  const supporter = await request(url, { token:session.supporter_token });
  check(supporter.supporter_status === 'pending', 'opening does not acknowledge');
  check(supporter.objects.length === 1 && supporter.objects[0].object_id === sharedItem.object.object_id, 'supporter sees selected scope only');
  await request(url + '/objects/' + privateItem.object.object_id, { token:session.supporter_token, status:404 });
  await post(url + '/objects', session.supporter_token, privateItem.body, 403);
  await post(url + '/command', session.recovery_token, {request_id:randomUUID(),action:'acknowledge'}, 403);
  await request(url, { token:'x'.repeat(43), status:403 });
  await request(url, { status:401 });
  const ack = {request_id:randomUUID(),action:'acknowledge'};
  const acknowledged = await post(url + '/command', session.supporter_token, ack);
  check(acknowledged.supporter_status === 'acknowledged', 'explicit availability acknowledged');
  now += 1000;
  const retried = await post(url + '/command', session.supporter_token, ack);
  check(retried.acknowledged_at === acknowledged.acknowledged_at, 'ack retry keeps original timestamp');
  await post(url + '/command', session.supporter_token, {...ack, action:'decline'}, 409);
  const contacted = await post(url + '/command', session.supporter_token, {request_id:randomUUID(),action:'request_contact'});
  check(contacted.contact_requested_at === now, 'contact request persisted without delivery claim');
  now += 31 * 60000;
  const overdue = await request(url, {token:session.owner_token});
  check(overdue.check_in_overdue && overdue.owner_status === 'open', 'overdue does not infer detention or harm');
  const checkedIn = await post(url + '/command', session.owner_token, {request_id:randomUUID(),action:'check_in'});
  check(checkedIn.check_in_due === now + 30 * 60000 && !checkedIn.check_in_overdue, 'check-in retains selected interval');
  const other = await post('/api/sessions', null, {...createBody, request_id:randomUUID()});
  await request(`/api/sessions/${other.session_id}`, {token:session.owner_token, status:403});
  await post(url + '/command', session.owner_token, {request_id:randomUUID(),action:'revoke'});
  await request(url, {token:session.supporter_token,status:403});
  await request(url + '/objects/' + sharedItem.object.object_id, {token:session.supporter_token,status:403});
  const files = await fs.readdir(directory);
  for (const name of files) {
    const bytes = await fs.readFile(path.join(directory, name));
    check(!bytes.includes(Buffer.from(value.station)) && !bytes.includes(Buffer.from('PRIVATE SYNTHETIC NOTE')), 'disk has no plaintext note');
    check(!bytes.includes(Buffer.from(session.owner_token)) && !bytes.includes(Buffer.from(password)), 'disk has no raw capability or key');
  }
  await service.close();
  service = await startServer({directory,port:0,clock:()=>now}); origin = `http://localhost:${service.port}`;
  const recovered = await request(url, {token:session.recovery_token});
  check(recovered.objects.length === 2 && recovered.supporter_status === 'acknowledged', 'restart preserves encrypted records and responses');
  const downloaded = await request(url + '/objects/' + privateItem.object.object_id, {token:session.recovery_token});
  const restored = await open(Uint8Array.from(Buffer.from(downloaded.data,'base64')), password, privateItem.object);
  check(restored.note === 'PRIVATE SYNTHETIC NOTE', 'independent read-only recovery decrypts original bytes');
  const objectPath = path.join(directory, session.session_id + '-' + privateItem.object.object_id + '.enc');
  const diskBytes = await fs.readFile(objectPath); diskBytes[diskBytes.length-1] ^= 1; await fs.writeFile(objectPath,diskBytes);
  await request(url + '/objects/' + privateItem.object.object_id, {token:session.recovery_token,status:409});
  // Restore only the synthetic fixture to continue the independent expiry case.
  await fs.writeFile(objectPath, Buffer.from(privateItem.body.data,'base64'));
  await post(url + '/command', session.owner_token, {request_id:randomUUID(),action:'safe'});
  await post(url + '/objects', session.owner_token, {...sharedItem.body, object_id:randomUUID()},409);
  now += 86400001;
  await request(url, {token:session.recovery_token,status:404});
  check((await fs.readdir(directory)).every(name=>!name.startsWith(session.session_id+'-')), 'expired synthetic ciphertext purged');
  const manifest = await fs.readFile(path.join(root,'apps/android/src/main/AndroidManifest.xml'),'utf8');
  const network = await fs.readFile(path.join(root,'apps/android/src/main/res/xml/station_demo_network.xml'),'utf8');
  check(manifest.includes('android.permission.INTERNET') && network.includes('<base-config cleartextTrafficPermitted="false"'), 'network capability explicitly bounded');
  check(network.includes('includeSubdomains="false">localhost</domain>'), 'cleartext exception localhost only');
  const native = await fs.readFile(path.join(root,'apps/android/src/main/java/org/nyayasaathi/prototype/solod0/StationSupportDemoActivity.java'),'utf8');
  check(!native.includes('EncryptedNotebookStore') && !native.includes('TrustedContactStore') && !native.includes('Log.'), 'native adapter does not access vault or log private data');
  check(native.includes('FLAG_SECURE') && native.includes('setAllowFileAccess(false)') && native.includes('handler.cancel()'), 'native screen and WebView boundaries wired');
  console.log(`PASS STATION_SUPPORT_ASSERTIONS=${checks}; platform crypto, roles, scope, persistence, retry, tamper, expiry`);
} finally { await service.close(); }
