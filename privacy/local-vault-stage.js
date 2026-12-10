'use strict';
// Synthetic-only HTTPS harness. No production integration, authentication, or storage.
const https = require('node:https');
const {randomBytes, createHash} = require('node:crypto');
const {once} = require('node:events');
const ID = /^[a-z0-9_-]{1,48}$/;
const TOKEN = /^Bearer ([A-Za-z0-9_-]{43})$/;
const MAX_BODY = 1_420_000;
const now = () => Date.now();

function decodeShape(x, min, max) {
  if (typeof x !== 'string' || x.length > Math.ceil(max * 4 / 3) || !/^[A-Za-z0-9_-]+$/.test(x)) return false;
  const buf = Buffer.from(x, 'base64url');
  return buf.length >= min && buf.length <= max && buf.toString('base64url') === x;
}

function envelopeShape(e) {
  return !!e && Object.keys(e).sort().join(',') === 'ciphertext,nonce,salt,suite,version' &&
    e.version === 1 && e.suite === 'PBKDF2-SHA256-600000/A256GCM' &&
    decodeShape(e.salt,16,16) && decodeShape(e.nonce,12,12) &&
    decodeShape(e.ciphertext,18,1024 * 1024 + 16);
}

function reply(res, status, result) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  });
  res.end(JSON.stringify(result));
}

async function readJSON(req) {
  let count = 0;
  const chunks = [];
  for await (const chunk of req) {
    count += chunk.length;
    if (count > MAX_BODY) throw new RangeError('Request exceeds limit');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const hash = token => createHash('sha256').update(token).digest('hex');

async function createLocalStage({key, cert, clock = now}) {
  // Trusted test-runner controls live only in this closure. No issuance/revocation HTTP routes.
  const sessions = new Map();
  const devices = new Map();
  const records = new Map();
  let origin;

  function issueFixtureSession(owner, device, role = 'owner', ttl = 60000) {
    if (!ID.test(owner) || !ID.test(device) || !['owner','partner'].includes(role) ||
        !Number.isSafeInteger(ttl) || ttl < 1 || ttl > 600000) throw new TypeError('Invalid fixture grant');
    if (!devices.has(owner+'/'+device)) devices.set(owner+'/'+device, true);
    if (!devices.get(owner+'/'+device)) throw new Error('Fixture device revoked');
    const token = randomBytes(32).toString('base64url');
    sessions.set(hash(token), {owner, device, role, expiry: clock() + ttl});
    return token;
  }

  function revokeFixtureDevice(owner, device) { devices.set(owner+'/'+device, false); }

  function authorized(req) {
    const match = TOKEN.exec(req.headers.authorization || '');
    const s = match && sessions.get(hash(match[1]));
    if (!s || s.expiry <= clock() || devices.get(s.owner+'/'+s.device) !== true) return null;
    return s;
  }

  const server = https.createServer({key, cert, requestTimeout: 5000, headersTimeout: 4000}, async (req, res) => {
    // Reject requests addressed to another host or sent by another browser origin.
    if (req.headers.host !== new URL(origin).host || (req.headers.origin && req.headers.origin !== origin)) {
      return reply(res,403,{error:'Request denied'});
    }
    const match = /^\/v1\/records\/([a-z0-9_-]{1,48})$/.exec(req.url);
    if (!match || !['GET','PUT'].includes(req.method)) return reply(res,404,{error:'Not found'});
    const session = authorized(req);
    if (!session) return reply(res,401,{error:'Sign in required'});
    if (session.role !== 'owner') return reply(res,403,{error:'Request denied'});
    const scope = session.owner+'/'+match[1];
    if (req.method === 'GET') {
      const record = records.get(scope);
      return record ? reply(res,200,record) : reply(res,404,{error:'Not found'});
    }
    if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') {
      return reply(res,403,{error:'Request denied'});
    }
    if (+req.headers['content-length'] > MAX_BODY) return reply(res,413,{error:'Request exceeds limit'});
    let body;
    try {body = await readJSON(req);} catch {
      if (!res.destroyed) reply(res,400,{error:'Invalid request'});
      return;
    }
    if (!authorized(req)) return reply(res,401,{error:'Sign in required'});
    if (!body || Object.keys(body).sort().join(',') !== 'envelope,expectedRevision' ||
        !Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 0 ||
        !envelopeShape(body.envelope)) return reply(res,400,{error:'Invalid request'});
    const revision = records.get(scope)?.revision ?? 0;
    if (body.expectedRevision !== revision) return reply(res,409,{error:'Record changed'});
    // No await between revision check and write. Production requires a transactional equivalent.
    records.set(scope,{revision:revision+1,envelope:body.envelope});
    return reply(res,200,{revision:revision+1});
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  origin = 'https://127.0.0.1:'+server.address().port;
  return {origin,issueFixtureSession,revokeFixtureDevice,close() {
    server.closeAllConnections();
    return new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));
  }};
}

module.exports = {createLocalStage};
