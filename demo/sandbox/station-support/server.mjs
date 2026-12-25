import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const MAX_ITEM = 12 * 1024 * 1024, MAX_TOTAL = 24 * 1024 * 1024;
const hash = value => createHash('sha256').update(value).digest('hex');
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const token = () => randomBytes(32).toString('base64url');
function requireValue(value, code = 400) { if (!value) { const e = Error('Request rejected'); e.status = code; throw e; } }
function exact(value, fields) {
  requireValue(value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).sort().join(',') === [...fields].sort().join(','));
}
async function atomic(file, value) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  const handle = await fs.open(tmp, 'wx', 0o600);
  try { await handle.writeFile(value); await handle.sync(); } finally { await handle.close(); }
  try { await fs.rename(tmp, file); } catch (error) { await fs.unlink(tmp).catch(() => {}); throw error; }
}
function status(session, role, now) {
  return { session_id: session.id, role, owner_status: session.owner_status,
    supporter_status: session.supporter_status, supporter_revoked: session.supporter_revoked,
    check_in_due: session.check_in_due, check_in_overdue: session.owner_status === 'open' && now > session.check_in_due,
    last_owner_update: session.last_owner_update, acknowledged_at: session.acknowledged_at,
    contact_requested_at: session.contact_requested_at, expires_at: session.expires_at,
    objects: session.objects.filter(item => role !== 'supporter' || item.kind === 'shared').map(item => ({...item})) };
}

/** Loopback service. Optional exact-origin proxy profile is synthetic-only. */
export async function startServer({ directory = path.resolve(ROOT, '../../.local/station-support'), port = 8787,
  clock = Date.now, publicOrigin = null, creationSecret = null } = {}) {
  requireValue(Number.isInteger(port) && port >= 0 && port <= 65535);
  requireValue(publicOrigin === null || /^https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com$/.test(publicOrigin));
  requireValue(publicOrigin === null ? creationSecret === null : /^[A-Za-z0-9_-]{43}$/.test(creationSecret || ''));
  const creationHash = creationSecret ? Buffer.from(hash(creationSecret), 'hex') : null;
  directory = path.resolve(directory);
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  const sessions = new Map();
  const stateFile = path.join(directory, 'sessions.json');
  let disk;
  try { disk = JSON.parse(await fs.readFile(stateFile, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw Error('Demo state cannot be read safely'); }
  if (disk) {
    requireValue(disk.version === 1 && Array.isArray(disk.sessions) && disk.sessions.length <= 20);
    for (const session of disk.sessions) {
      requireValue(uuid(session.id) && Array.isArray(session.objects) && session.objects.length <= 128);
      sessions.set(session.id, session);
    }
  }
  let serial = Promise.resolve();
  const persist = () => atomic(stateFile, JSON.stringify({ version: 1, sessions: [...sessions.values()] }));
  async function purge() {
    let changed = false;
    for (const [id, session] of sessions) {
      if (session.expires_at > clock()) continue;
      // Delete only this service's UUID-named, expired synthetic object files.
      for (const file of await fs.readdir(directory)) {
        if (file.startsWith(id + '-') && /^.{36}-[0-9a-f-]{36}\.enc(?:\.[0-9a-f-]{36}\.tmp)?$/.test(file))
          await fs.unlink(path.join(directory, file)).catch(e => { if (e.code !== 'ENOENT') throw e; });
      }
      sessions.delete(id); changed = true;
    }
    if (changed) await persist();
  }
  await purge();
  const rates = new Map();
  let activePort;
  const server = http.createServer((req, res) => {
    const execute = async () => {
      const origin = `http://localhost:${activePort}`;
      const alternate = `http://127.0.0.1:${activePort}`;
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'");
      res.setHeader('Permissions-Policy', 'camera=(), geolocation=()');
      try {
        requireValue(req.headers.host === `localhost:${activePort}` || req.headers.host === `127.0.0.1:${activePort}`, 403);
        requireValue(!req.headers.origin || [origin, alternate, publicOrigin].includes(req.headers.origin), 403);
        if (publicOrigin && req.method === 'POST') requireValue([origin, alternate, publicOrigin].includes(req.headers.origin), 403);
        const url = new URL(req.url, origin);
        requireValue(url.search === '' && !url.pathname.includes('%'), 400);
        if (req.method === 'GET' && ['/', '/owner', '/support', '/recover', '/app.mjs', '/transport.mjs', '/style.css'].includes(url.pathname)) {
          const name = url.pathname.endsWith('.mjs') || url.pathname.endsWith('.css') ? url.pathname.slice(1) : 'index.html';
          res.setHeader('Content-Type', name.endsWith('.mjs') ? 'text/javascript; charset=utf-8' : name.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8');
          res.end(await fs.readFile(path.join(ROOT, name))); return;
        }
        if (req.method === 'GET' && url.pathname === '/health') {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ mode: publicOrigin ? 'synthetic-free-tunnel' : 'synthetic-loopback-only', version: 1,
            ...(publicOrigin ? { public_origin: publicOrigin } : {}) })); return;
        }
        await purge();
        const rateKey = hash(req.headers.authorization || 'create');
        const bucket = Math.floor(clock() / 60000), rate = rates.get(rateKey);
        const count = rate?.bucket === bucket ? rate.count + 1 : 1;
        requireValue(count <= 240, 429);
        if (rates.size > 500) rates.clear();
        rates.set(rateKey, { bucket, count });
        let body;
        if (req.method === 'POST') {
          if (publicOrigin && url.pathname === '/api/sessions') {
            const supplied = req.headers['x-station-demo'];
            requireValue(typeof supplied === 'string' && /^[A-Za-z0-9_-]{43}$/.test(supplied)
              && timingSafeEqual(Buffer.from(hash(supplied), 'hex'), creationHash), 403);
          }
          requireValue(req.headers['content-type'] === 'application/json', 415);
          const parts = []; let size = 0;
          for await (const part of req) { size += part.length; requireValue(size <= MAX_ITEM * 1.4 + 8192, 413); parts.push(part); }
          try { body = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { requireValue(false); }
        }
        if (url.pathname === '/api/sessions' && req.method === 'POST') {
          exact(body, ['synthetic_only', 'check_in_minutes', 'request_id']);
          requireValue(body.synthetic_only === true && [15, 30, 60].includes(body.check_in_minutes) && uuid(body.request_id));
          // Creation responses contain raw role tokens only once. Client retains its
          // request ID but a lost creation response can only leave an expiring orphan.
          requireValue(sessions.size < 20, 429);
          requireValue(![...sessions.values()].some(s => s.request_id === body.request_id), 409);
          const id = randomUUID(), owner = token(), supporter = token(), recovery = token(), now = clock();
          const session = { id, request_id: body.request_id, owner_hash: hash(owner), supporter_hash: hash(supporter),
            recovery_hash: hash(recovery), owner_status: 'open', supporter_status: 'pending', supporter_revoked: false,
            last_owner_update: now, check_in_minutes: body.check_in_minutes, check_in_due: now + body.check_in_minutes * 60000,
            acknowledged_at: null, contact_requested_at: null, expires_at: now + 86400000,
            objects: [], commands: [] };
          sessions.set(id, session);
          try { await persist(); } catch (error) { sessions.delete(id); throw error; }
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ...status(session, 'owner', clock()), owner_token: owner, supporter_token: supporter, recovery_token: recovery })); return;
        }
        const match = /^\/api\/sessions\/([0-9a-f-]{36})(?:\/(objects|command)(?:\/([0-9a-f-]{36}))?)?$/.exec(url.pathname);
        requireValue(match && uuid(match[1]), 404);
        const session = sessions.get(match[1]); requireValue(session, 404);
        requireValue(/^Bearer [A-Za-z0-9_-]{43}$/.test(req.headers.authorization || ''), 401);
        const supplied = Buffer.from(hash(req.headers.authorization.slice(7)), 'hex');
        const role = ['owner', 'supporter', 'recovery'].find(role => timingSafeEqual(supplied, Buffer.from(session[role + '_hash'], 'hex')));
        requireValue(role && !(role === 'supporter' && session.supporter_revoked), 403);
        if (!match[2] && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(status(session, role, clock()))); return;
        }
        if (match[2] === 'objects' && match[3] && req.method === 'GET') {
          const item = session.objects.find(i => i.object_id === match[3]);
          requireValue(item && (role !== 'supporter' || item.kind === 'shared'), 404);
          const bytes = await fs.readFile(path.join(directory, session.id + '-' + item.object_id + '.enc'));
          requireValue(bytes.length === item.bytes && hash(bytes) === item.sha256, 409);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ...item, data: bytes.toString('base64') })); return;
        }
        if (match[2] === 'objects' && !match[3] && req.method === 'POST') {
          requireValue(role === 'owner', 403);
          exact(body, ['object_id', 'kind', 'sha256', 'data']);
          requireValue(uuid(body.object_id) && ['shared', 'private', 'audio'].includes(body.kind)
            && /^[0-9a-f]{64}$/.test(body.sha256) && typeof body.data === 'string');
          const bytes = Buffer.from(body.data, 'base64');
          requireValue(bytes.length >= 65 && bytes.length <= MAX_ITEM && bytes.toString('base64') === body.data
            && bytes.subarray(0, 8).toString() === 'NSAE0001' && hash(bytes) === body.sha256);
          const existing = session.objects.find(i => i.object_id === body.object_id);
          if (existing) {
            requireValue(existing.sha256 === body.sha256 && existing.kind === body.kind && existing.bytes === bytes.length, 409);
            const current = await fs.readFile(path.join(directory, session.id + '-' + existing.object_id + '.enc'));
            requireValue(current.length === existing.bytes && hash(current) === existing.sha256, 409);
            res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(existing)); return;
          }
          requireValue(session.owner_status === 'open', 409);
          requireValue(session.objects.length < 128 && session.objects.reduce((sum, i) => sum + i.bytes, 0) + bytes.length <= MAX_TOTAL, 413);
          const receipt = { object_id: body.object_id, kind: body.kind, sha256: body.sha256, bytes: bytes.length,
            received_at: clock(), sequence: session.objects.length };
          await atomic(path.join(directory, session.id + '-' + body.object_id + '.enc'), bytes);
          const previous = session.last_owner_update;
          session.objects.push(receipt); session.last_owner_update = clock();
          try { await persist(); } catch (error) { session.objects.pop(); session.last_owner_update = previous; throw error; }
          res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(receipt)); return;
        }
        if (match[2] === 'command' && !match[3] && req.method === 'POST') {
          exact(body, ['request_id', 'action']); requireValue(uuid(body.request_id));
          const allowed = role === 'owner' ? ['check_in', 'safe', 'close', 'revoke']
            : role === 'supporter' ? ['acknowledge', 'decline', 'request_contact'] : [];
          requireValue(allowed.includes(body.action), 403);
          const previous = session.commands.find(c => c.request_id === body.request_id);
          if (previous) requireValue(previous.action === body.action && previous.role === role, 409);
          else {
            requireValue(session.commands.length < 256, 429);
            requireValue(session.owner_status === 'open' || (role === 'owner' && body.action === 'revoke'), 409);
            const backup = structuredClone(session), now = clock();
            if (body.action === 'acknowledge') { session.supporter_status = 'acknowledged'; session.acknowledged_at = now; }
            if (body.action === 'decline') { session.supporter_status = 'declined'; session.acknowledged_at = null; }
            if (body.action === 'request_contact') session.contact_requested_at = now;
            if (body.action === 'check_in') session.check_in_due = now + session.check_in_minutes * 60000;
            if (body.action === 'safe') session.owner_status = 'safe';
            if (body.action === 'close') session.owner_status = 'closed';
            if (body.action === 'revoke') session.supporter_revoked = true;
            if (role === 'owner') session.last_owner_update = now;
            session.commands.push({ ...body, role });
            try { await persist(); } catch (error) { sessions.set(session.id, backup); throw error; }
          }
          res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(status(sessions.get(session.id), role, clock()))); return;
        }
        requireValue(false, 404);
      } catch (error) {
        if (!res.headersSent) { res.statusCode = error.status || 503; res.setHeader('Content-Type', 'application/json'); }
        res.end(JSON.stringify({ code: res.statusCode === 503 ? 'DEMO_STORAGE_UNAVAILABLE' : 'REQUEST_NOT_ACCEPTED' }));
      }
    };
    serial = serial.then(execute, execute);
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000; server.maxRequestsPerSocket = 100;
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  activePort = server.address().port;
  const cleanupTimer = setInterval(() => { serial = serial.then(purge).catch(() => {}); }, 60000);
  cleanupTimer.unref();
  server.on('close', () => clearInterval(cleanupTimer));
  return { server, port: activePort, directory, close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }) };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const demo = await startServer();
  process.stdout.write(`Station support synthetic demo: http://localhost:${demo.port}\nLoopback only. No public cloud service.\n`);
}
