'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const Client = require('../privacy/owner-vault-client.js');
const Crypto = require('../privacy/owner-vault-crypto.js');
const WORKSPACE = '11111111-1111-4111-8111-111111111111';
const copy = value => value == null ? value : JSON.parse(JSON.stringify(value));
const payload = note => JSON.stringify({version: 1, records: [{id: 'fictional-record', note}]});
const validateJson = text => { const value = JSON.parse(text); if (value.version !== 1 || !Array.isArray(value.records)) throw Error('Invalid private payload'); };
function memoryStore() {
  const values = new Map(), writes = [];
  return {values, writes, supportsRecovery: true,
    async load(workspace) { return copy(values.get(workspace) ?? null); },
    async compareAndSave(workspace, value, expected, {preservePrevious = false} = {}) {
      if ((values.get(workspace)?.local_revision ?? 0) !== expected) { const error = Error('Another tab changed this vault'); error.code = 'LOCAL_CHANGED'; throw error; }
      const previous = values.get(workspace), recoveryId = preservePrevious && previous?.pending ? workspace + ':recovery:' + previous.local_revision : null;
      if (recoveryId) values.set(recoveryId, copy(previous));
      values.set(workspace, copy(value)); writes.push(copy(value));
      return recoveryId;
    },
    async listRecoveries(workspace) { return [...values].filter(([id]) => id.startsWith(workspace + ':recovery:')).map(([id, record]) => ({id, record: copy(record)})); }
  };
}
function server() {
  let row = null, authHash = null;
  const calls = [], controls = {offline: false, reject: false, losePushAck: false, beforePull: null};
  async function rpc(action, data) {
    calls.push({action, data: copy(data)});
    if (controls.offline) throw new TypeError('Synthetic network failure');
    if (controls.reject) { const error = Error('Synthetic denied'); error.status = 403; throw error; }
    if (action === 'create') {
      if (row) throw Error('Synthetic existing vault');
      authHash = data.auth_hash;
      row = {workspace: WORKSPACE, revision: 1, key_epoch: 1, envelope: copy(data.envelope)};
    } else if (action === 'join') {
      if (createHash('sha256').update(data.code).digest('hex') !== authHash) { const error = Error('Wrong key'); error.status = 403; throw error; }
    } else if (action === 'pull') { if (controls.beforePull) await controls.beforePull(); }
    else if (action === 'push' || action === 'rotate') {
      if (data.expected !== row.revision || data.expected_epoch !== row.key_epoch) return {...copy(row), conflict: true};
      if (action === 'rotate') {
        if (createHash('sha256').update(data.code).digest('hex') !== authHash) throw Error('Wrong rotation proof');
        authHash = data.auth_hash;
      }
      row = {...row, revision: row.revision + 1, key_epoch: row.key_epoch + (action === 'rotate' ? 1 : 0), envelope: copy(data.envelope)};
      if (controls.losePushAck) { controls.losePushAck = false; throw new TypeError('Synthetic lost acknowledgement'); }
    }
    return copy(row);
  }
  return {rpc, calls, controls, row: () => copy(row),
    async change(text, key, newEpoch = row.key_epoch) { row = {...row, revision: row.revision + 1, key_epoch: newEpoch, envelope: await Crypto.seal(text, key, WORKSPACE, newEpoch)}; },
    setRow(value) { row = copy(value); }
  };
}
function harness({backend = server(), store = memoryStore(), target = WORKSPACE} = {}) {
  return {backend, store, client: Client.create({rpc: backend.rpc, workspace: () => target, crypto: Crypto, validateJson, store})};
}

test('new vault and backup store only ciphertext; master and clinical text never enter RPC', async () => {
  const {client, backend, store} = harness(), key = Crypto.generateMasterKey(), text = payload('FICTIONAL PRIVATE ORCHID');
  const state = await client.setup(key, text);
  assert.equal(state.status, 'synced'); assert.equal(state.revision, 1); assert.equal(state.busy, false);
  assert.equal(await client.read(), text);
  const serialized = JSON.stringify({calls: backend.calls, local: [...store.values], backup: await client.backup()});
  assert.ok(!serialized.includes(key)); assert.ok(!serialized.includes('ORCHID')); assert.ok(!serialized.includes('fictional-record'));
  client.lock(); assert.equal(client.getSnapshot().locked, true); await assert.rejects(client.read(), /Unlock/);
  const backup = await client.backup(); assert.equal(backup.format, 'balance-owner-vault-backup-v1'); assert.equal(backup.key_epoch, 1);
});

test('offline saves survive a new client and synchronize without invented success', async () => {
  const h = harness(), key = Crypto.generateMasterKey(); await h.client.setup(key, payload('initial'));
  h.backend.controls.offline = true;
  const pending = await h.client.save(payload('fictional offline edit'));
  assert.equal(pending.status, 'offline'); assert.equal(pending.pending, true); assert.equal(pending.revision, 1);
  h.client.lock();
  const reopened = harness({backend: h.backend, store: h.store}).client;
  assert.equal((await reopened.unlock(key)).status, 'offline'); assert.equal(await reopened.read(), payload('fictional offline edit'));
  h.backend.controls.offline = false;
  const done = await reopened.sync(); assert.equal(done.status, 'synced'); assert.equal(done.pending, false); assert.equal(done.revision, 2);
});

test('lost server acknowledgement is reconciled by ciphertext identity without a second write', async () => {
  const {client, backend} = harness(), key = Crypto.generateMasterKey(); await client.setup(key, payload('initial'));
  backend.controls.losePushAck = true;
  assert.equal((await client.save(payload('committed once'))).pending, true);
  assert.equal(backend.row().revision, 2);
  assert.equal((await client.sync()).status, 'synced'); assert.equal(backend.row().revision, 2);
  assert.equal(backend.calls.filter(call => call.action === 'push').length, 1);
});

test('conflicts preserve local edits and stale confirmation never overwrites a newer cloud copy', async () => {
  const {client, backend} = harness(), key = Crypto.generateMasterKey(); await client.setup(key, payload('initial'));
  await backend.change(payload('other device one'), key);
  assert.equal((await client.save(payload('this device'))).status, 'conflict');
  assert.equal(await client.read(), payload('this device'));
  await backend.change(payload('other device two'), key);
  assert.equal((await client.keepLocal()).status, 'conflict'); assert.equal(backend.row().revision, 3);
  assert.equal((await client.keepLocal()).status, 'synced'); assert.equal(backend.row().revision, 4);
  assert.equal(await Crypto.open(backend.row().envelope, key, WORKSPACE, 1), payload('this device'));
});

test('useRemote is explicit, validates decrypted data and rechecks the displayed conflict', async () => {
  const {client, backend} = harness(), key = Crypto.generateMasterKey(); await client.setup(key, payload('initial'));
  await backend.change(payload('remote'), key); await client.save(payload('pending local'));
  await backend.change(payload('new remote'), key);
  assert.equal((await client.useRemote()).status, 'conflict'); assert.equal(await client.read(), payload('pending local'));
  assert.equal((await client.useRemote()).status, 'synced'); assert.equal(await client.read(), payload('new remote'));
});

test('invalid remote payload or wrong master never replaces a saved encrypted copy', async () => {
  const {client, backend, store} = harness(), key = Crypto.generateMasterKey(); await client.setup(key, payload('initial'));
  const before = copy([...store.values]); client.lock();
  await assert.rejects(client.unlock(Crypto.generateMasterKey())); assert.deepEqual([...store.values], before);
  await backend.change('{"unexpected":true}', key);
  await assert.rejects(client.unlock(key), /Invalid private payload/); assert.deepEqual([...store.values], before);
  assert.equal(client.getSnapshot().locked, true);
});

test('authorization rejection never falls back to offline success', async () => {
  const {client, backend} = harness(), key = Crypto.generateMasterKey(); await client.setup(key, payload('initial')); client.lock();
  backend.controls.reject = true;
  await assert.rejects(client.unlock(key)); assert.equal(client.getSnapshot().locked, true); assert.equal(client.getSnapshot().status, 'error');
});

test('an explicit server denial wins over an offline browser flag during unlock', async () => {
  const {client, backend} = harness(), key = Crypto.generateMasterKey(); await client.setup(key, payload('previously downloaded')); client.lock();
  backend.controls.reject = true;
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {onLine: false}});
  try {
    await assert.rejects(client.unlock(key)); assert.equal(client.getSnapshot().status, 'error'); assert.equal(client.getSnapshot().locked, true);
    assert.equal((await client.openLocal(key)).status, 'local'); assert.equal(await client.read(), payload('previously downloaded'));
  } finally {
    if (previous) Object.defineProperty(globalThis, 'navigator', previous); else delete globalThis.navigator;
  }
});

test('locking during a request prevents plaintext or key from reopening after it completes', async () => {
  const {client, backend} = harness(), key = Crypto.generateMasterKey(); await client.setup(key, payload('initial'));
  let release, entered; const ready = new Promise(resolve => { entered = resolve; });
  backend.controls.beforePull = () => { entered(); return new Promise(resolve => { release = resolve; }); };
  const syncing = client.sync(); await ready; client.lock(); release();
  await assert.rejects(syncing, /locked/); assert.equal(client.getSnapshot().locked, true); assert.equal(client.getSnapshot().status, 'locked');
  await assert.rejects(client.read(), /Unlock/);
});

test('cross-tab encrypted local changes reject stale writes instead of replacing the other tab', async () => {
  const h = harness(), key = Crypto.generateMasterKey(); await h.client.setup(key, payload('initial'));
  const second = harness({backend: h.backend, store: h.store}).client; await second.unlock(key);
  await assert.rejects(h.client.save(payload('stale tab')), /Another tab/);
  assert.equal(await second.read(), payload('initial')); assert.equal(h.backend.row().revision, 1);
});

test('atomic rotation changes epoch and key only after cloud confirmation; old key fails', async () => {
  const {client, backend, store} = harness(), old = Crypto.generateMasterKey(), next = Crypto.generateMasterKey();
  await client.setup(old, payload('kept through rotation'));
  const rotated = await client.rotate(next); assert.equal(rotated.status, 'synced'); assert.equal(rotated.keyEpoch, 2);
  assert.equal(await client.read(), payload('kept through rotation'));
  const serialized = JSON.stringify({calls: backend.calls, values: [...store.values]}); assert.ok(!serialized.includes(old)); assert.ok(!serialized.includes(next));
  client.lock(); await assert.rejects(client.unlock(old, {join: true}));
  assert.equal((await client.unlock(next, {join: true})).status, 'synced');
});

test('rotation storage failure leaves recoverable cloud data under the saved new key', async () => {
  const h = harness(), old = Crypto.generateMasterKey(), next = Crypto.generateMasterKey(); await h.client.setup(old, payload('recoverable'));
  const original = h.store.compareAndSave; h.store.compareAndSave = async () => { throw Error('Synthetic quota failure'); };
  await assert.rejects(h.client.rotate(next), /cloud key changed/); assert.equal(h.backend.row().key_epoch, 2);
  h.store.compareAndSave = original; h.client.lock();
  assert.equal((await h.client.unlock(next, {join: true})).status, 'synced'); assert.equal(await h.client.read(), payload('recoverable'));
});

test('a server rollback cannot replace a newer confirmed local revision', async () => {
  const {client, backend, store} = harness(), key = Crypto.generateMasterKey(); await client.setup(key, payload('old')); const old = backend.row();
  await client.save(payload('new')); const before = copy([...store.values]); backend.setRow(old);
  assert.equal((await client.sync()).status, 'error'); assert.deepEqual([...store.values], before); assert.equal(await client.read(), payload('new'));
  client.lock(); await assert.rejects(client.unlock(key), /older encrypted revision/); assert.deepEqual([...store.values], before);
});

test('encrypted backups read the durable latest copy after another tab changes it', async () => {
  const h = harness(), key = Crypto.generateMasterKey(); await h.client.setup(key, payload('initial'));
  const second = harness({backend: h.backend, store: h.store}).client; await second.unlock(key);
  h.backend.controls.offline = true; await second.save(payload('newer durable pending copy'));
  const backup = await h.client.backup();
  assert.equal(await Crypto.open(backup.envelope, key, backup.workspace, backup.key_epoch), payload('newer durable pending copy'));
});

test('fresh-device join derives enrollment credential and validates cloud before persisting', async () => {
  const h = harness(), key = Crypto.generateMasterKey(); await h.client.setup(key, payload('joined safely'));
  const second = harness({backend: h.backend, target: null});
  const state = await second.client.unlock(key, {join: true, name: 'Fictional test device'});
  assert.equal(state.workspace, WORKSPACE); assert.equal(state.status, 'synced'); assert.equal(await second.client.read(), payload('joined safely'));
  assert.ok(!JSON.stringify(h.backend.calls).includes(key));
});

test('pending old-key copy survives rotation and explicit current-cloud recovery in a durable archive', async () => {
  const first = harness(), old = Crypto.generateMasterKey(), next = Crypto.generateMasterKey(); await first.client.setup(old, payload('shared initial'));
  const second = harness({backend: first.backend}); await second.client.unlock(old, {join: true});
  first.backend.controls.offline = true; await second.client.save(payload('offline private change')); second.client.lock();
  first.backend.controls.offline = false; await first.client.rotate(next);
  await assert.rejects(second.client.unlock(next, {join: true}), /unsynced records/);
  const callsBefore = first.backend.calls.length;
  assert.equal((await second.client.openLocal(old)).status, 'local'); assert.equal(first.backend.calls.length, callsBefore);
  assert.equal(await second.client.read(), payload('offline private change'));
  const state = await second.client.adoptCloud(next); assert.equal(state.status, 'synced'); assert.equal(state.keyEpoch, 2); assert.equal(state.recoveryCount, 1);
  assert.equal(await second.client.read(), payload('shared initial'));
  const backups = await second.client.recoveryBackups(); assert.equal(backups.length, 1);
  assert.equal(await Crypto.open(backups[0].backup.envelope, old, WORKSPACE, 1), payload('offline private change'));
  second.client.lock(); const fresh = harness({backend: first.backend, store: second.store}).client;
  assert.equal((await fresh.recoveryBackups()).length, 1);
});

test('lost rotation acknowledgement recovers with the saved new key without changing old local ciphertext prematurely', async () => {
  const h = harness(), old = Crypto.generateMasterKey(), next = Crypto.generateMasterKey(); await h.client.setup(old, payload('rotation reply lost'));
  const before = copy(h.store.values.get(WORKSPACE)); h.backend.controls.losePushAck = true;
  await assert.rejects(h.client.rotate(next)); assert.deepEqual(h.store.values.get(WORKSPACE), before); assert.equal(h.backend.row().key_epoch, 2);
  h.client.lock(); assert.equal((await h.client.unlock(next, {join: true})).status, 'synced'); assert.equal(await h.client.read(), payload('rotation reply lost'));
});
