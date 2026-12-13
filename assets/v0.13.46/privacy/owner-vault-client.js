/* Encrypted owner vault transport. No master key or cleartext is persisted. */
'use strict';

const BalanceOwnerVaultClient = (() => {
  const CACHE_FORMAT = 'balance-owner-vault-cache-v1';
  const BACKUP_FORMAT = 'balance-owner-vault-backup-v1';
  const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
  const integer = value => Number.isSafeInteger(value) && value >= 0;
  const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
  const sameEnvelope = (a, b) => a && b && ['version', 'suite', 'nonce', 'ciphertext'].every(key => a[key] === b[key]);
  function failure(code, message) { const error = new Error(message); error.code = code; return error; }
  const offline = error => {
    // A definite server refusal stays a refusal even if connectivity changed
    // while its response was in flight. Explicit local recovery remains available.
    if ((Number.isInteger(error?.status) && error.status >= 400) || error?.code === '42501' || error?.code === 'PGRST301' || error?.code === 'PGRST302' || error?.code === 'PGRST303') return false;
    return globalThis.navigator?.onLine === false || error?.network === true || error?.name === 'TypeError' || error?.name === 'AbortError';
  };
  const validEnvelope = value => value && typeof value === 'object' && Object.keys(value).sort().join(',') === 'ciphertext,nonce,suite,version' && value.version === 1 && value.suite === 'HKDF-SHA256/A256GCM' && typeof value.nonce === 'string' && typeof value.ciphertext === 'string' && value.ciphertext.length <= 1500000;
  function remoteRecord(value, expectedWorkspace) {
    if (!value || !uuid(value.workspace) || (expectedWorkspace && value.workspace !== expectedWorkspace) || !integer(value.revision) || value.revision < 1 || !integer(value.key_epoch) || value.key_epoch < 1 || !validEnvelope(value.envelope)) {
      throw failure('INVALID_REMOTE', 'The encrypted cloud record could not be verified. Your local copy is unchanged.');
    }
    return {workspace: value.workspace, revision: value.revision, key_epoch: value.key_epoch, envelope: clone(value.envelope)};
  }
  function cachedRecord(value, workspace) {
    if (value == null) return null;
    const keys = ['base_key_epoch', 'base_revision', 'envelope', 'format', 'key_epoch', 'local_revision', 'pending', 'revision', 'workspace'];
    if (Object.keys(value).sort().join(',') !== keys.sort().join(',') || value.format !== CACHE_FORMAT || value.workspace !== workspace || !integer(value.local_revision) || value.local_revision < 1 || typeof value.pending !== 'boolean' || !integer(value.base_revision) || value.base_revision < 1 || !integer(value.base_key_epoch) || value.base_key_epoch < 1 || value.base_revision !== value.revision || value.base_key_epoch !== value.key_epoch) {
      throw failure('INVALID_LOCAL', 'The encrypted local record needs recovery. It has not been replaced.');
    }
    remoteRecord(value, workspace);
    return clone(value);
  }

  /** Default store uses atomic local revision checks to protect other browser tabs. */
  function indexedDBStore(indexedDB = globalThis.indexedDB) {
    let opening;
    const open = () => opening || (opening = new Promise((resolve, reject) => {
      if (!indexedDB) { reject(failure('STORAGE', 'Encrypted browser storage is unavailable.')); return; }
      const request = indexedDB.open('balance-owner-vault-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('vault');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(failure('STORAGE', 'Encrypted browser storage could not be opened.'));
    }));
    return {
      supportsRecovery: true,
      async load(workspace) {
        const db = await open();
        return new Promise((resolve, reject) => {
          const request = db.transaction('vault').objectStore('vault').get(workspace);
          request.onsuccess = () => resolve(request.result ?? null);
          request.onerror = () => reject(failure('STORAGE', 'Encrypted browser storage could not be read.'));
        });
      },
      async compareAndSave(workspace, value, expectedLocalRevision, {preservePrevious = false} = {}) {
        const db = await open();
        return new Promise((resolve, reject) => {
          const transaction = db.transaction('vault', 'readwrite'), store = transaction.objectStore('vault');
          let changed = false, recoveryId = null;
          const request = store.get(workspace);
          request.onsuccess = () => {
            if ((request.result?.local_revision ?? 0) !== expectedLocalRevision) { changed = true; transaction.abort(); return; }
            if (preservePrevious && request.result?.pending) {
              recoveryId = workspace + ':recovery:' + request.result.local_revision;
              store.add({format: 'balance-owner-vault-recovery-v1', record: request.result}, recoveryId);
            }
            store.put(value, workspace);
          };
          transaction.oncomplete = () => resolve(recoveryId);
          transaction.onabort = transaction.onerror = () => reject(changed
            ? failure('LOCAL_CHANGED', 'Another tab saved private records. Lock and reopen before continuing.')
            : failure('STORAGE', 'The encrypted local copy could not be saved.'));
        });
      },
      async listRecoveries(workspace) {
        const db = await open();
        return new Promise((resolve, reject) => {
          const values = [], prefix = workspace + ':recovery:';
          const request = db.transaction('vault').objectStore('vault').openCursor();
          request.onsuccess = () => {
            const cursor = request.result;
            if (!cursor) { resolve(values); return; }
            if (typeof cursor.key === 'string' && cursor.key.startsWith(prefix) && cursor.value?.format === 'balance-owner-vault-recovery-v1') values.push({id: cursor.key, record: cursor.value.record});
            cursor.continue();
          };
          request.onerror = () => reject(failure('STORAGE', 'Previous encrypted copies could not be read.'));
        });
      }
    };
  }

  /**
   * create({rpc, workspace, crypto, validateJson, store?})
   * rpc(action,payload) calls only the private vault RPC. workspace() returns the
   * ordinary workspace already associated with this device, or null before join.
   * validateJson(text) MUST reject an unsupported/private payload before acceptance.
   * An injected store supplies load(workspace) and
   * compareAndSave(workspace, encryptedRecord, expectedLocalRevision, options).
   * Recovery-capable stores additionally expose supportsRecovery=true and
   * listRecoveries(workspace), and atomically archive a previous pending record
   * when options.preservePrevious=true before replacing its active slot.
   */
  function create({rpc, workspace, crypto, validateJson = text => JSON.parse(text), store = indexedDBStore()} = {}) {
    if (typeof rpc !== 'function' || typeof workspace !== 'function' || !crypto || typeof validateJson !== 'function') throw new TypeError('Vault transport, workspace, crypto and validator are required');
    let master = '', clear = '', record = null, conflict = null, status = 'locked', error = null, busy = false, generation = 0, operationId = 0, recoveryCount = 0;
    const listeners = new Set();
    const currentWorkspace = () => { const value = workspace(); if (value != null && !uuid(value)) throw failure('WORKSPACE', 'Reconnect your Balance workspace first.'); return value || null; };
    function getSnapshot() {
      return Object.freeze({locked: !master, status, workspace: record?.workspace ?? currentWorkspace(), revision: record?.revision ?? null, keyEpoch: record?.key_epoch ?? null, pending: !!record?.pending, busy, recoveryCount,
        conflict: conflict ? Object.freeze({revision: conflict.revision, keyEpoch: conflict.key_epoch, reason: conflict.reason || 'changed'}) : null, error});
    }
    const emit = () => { const snapshot = getSnapshot(); for (const listener of listeners) { try { listener(snapshot); } catch {} } return snapshot; };
    const setStatus = (next, message = null) => { status = next; error = message; return emit(); };
    const assertEpoch = epoch => { if (epoch !== generation) throw failure('LOCKED', 'The private vault was locked. Reopen it to continue.'); };
    const assertUnlocked = () => { if (!master || !record) throw failure('LOCKED', 'Unlock your private records first.'); const current = currentWorkspace(); if (current && current !== record.workspace) throw failure('WORKSPACE_CHANGED', 'Your Balance workspace changed. Lock and reopen private records.'); };
    async function operation(work) {
      if (busy) throw failure('BUSY', 'A private-record operation is still finishing.');
      const epoch = generation, id = ++operationId; busy = true; emit();
      let result;
      try { result = await work(epoch); }
      catch (cause) { if (epoch === generation) setStatus('error', cause?.code ? cause.message : 'The private record operation could not finish. Your saved copies are retained.'); throw cause; }
      finally { if (id === operationId) { busy = false; emit(); } }
      return result?.status ? getSnapshot() : result;
    }
    async function validate(text) { if (typeof text !== 'string') throw failure('INVALID_DATA', 'Private records must be serialized JSON.'); await validateJson(text); return text; }
    async function decrypt(remote, key) { return validate(await crypto.open(remote.envelope, key, remote.workspace, remote.key_epoch)); }
    async function recoveries(target) {
      if (!store.supportsRecovery || typeof store.listRecoveries !== 'function') return [];
      const copies = await store.listRecoveries(target);
      return copies.map(item => ({id: item.id, record: cachedRecord(item.record, target)})).sort((a, b) => b.record.local_revision - a.record.local_revision);
    }
    async function persist(value, expected, epoch, {preservePrevious = false} = {}) {
      assertEpoch(epoch);
      const current = currentWorkspace(); if (current && current !== value.workspace) throw failure('WORKSPACE_CHANGED', 'Your Balance workspace changed. Lock and reopen private records.');
      const next = {format: CACHE_FORMAT, workspace: value.workspace, revision: value.revision, key_epoch: value.key_epoch, envelope: clone(value.envelope), pending: !!value.pending, base_revision: value.revision, base_key_epoch: value.key_epoch, local_revision: expected + 1};
      const recoveryId = await store.compareAndSave(next.workspace, next, expected, {preservePrevious});
      assertEpoch(epoch);
      const after = currentWorkspace(); if (after && after !== value.workspace) throw failure('WORKSPACE_CHANGED', 'Your Balance workspace changed. Lock and reopen private records.');
      record = next;
      if (recoveryId) recoveryCount++;
      return next;
    }
    function markConflict(remote, reason = 'changed') { conflict = {...clone(remote), reason}; return setStatus('conflict'); }
    async function acceptRemote(remote, key, epoch, expected = record?.local_revision ?? 0, options = {}) {
      const text = await decrypt(remote, key); assertEpoch(epoch);
      await persist({...remote, pending: false}, expected, epoch, options);
      master = key; clear = text; conflict = null;
      return setStatus('synced');
    }
    async function processPush(result, epoch) {
      const remote = remoteRecord(result, record.workspace);
      if (result.conflict) return markConflict(remote, remote.key_epoch !== record.key_epoch ? 'key-changed' : 'changed');
      if (remote.key_epoch !== record.key_epoch || !sameEnvelope(remote.envelope, record.envelope)) throw failure('INVALID_REMOTE', 'The cloud did not confirm this encrypted change. Your local copy is retained.');
      return acceptRemote(remote, master, epoch);
    }
    async function reconcile(remote, epoch) {
      assertUnlocked(); assertEpoch(epoch);
      if (remote.revision < record.revision || remote.key_epoch < record.key_epoch) throw failure('REMOTE_ROLLBACK', 'The cloud returned an older encrypted revision. Your local copy is retained.');
      if (remote.key_epoch !== record.key_epoch) return markConflict(remote, 'key-changed');
      if (!record.pending) return acceptRemote(remote, master, epoch);
      await decrypt(remote, master); assertEpoch(epoch);
      if (sameEnvelope(remote.envelope, record.envelope)) return acceptRemote(remote, master, epoch);
      if (remote.revision !== record.base_revision) return markConflict(remote);
      const result = await rpc('push', {expected: record.base_revision, expected_epoch: record.base_key_epoch, envelope: clone(record.envelope)});
      assertEpoch(epoch); return processPush(result, epoch);
    }
    async function syncInternal(epoch) {
      assertUnlocked(); setStatus('syncing');
      try { const response = await rpc('pull', {}); assertEpoch(epoch); return await reconcile(remoteRecord(response, record.workspace), epoch); }
      catch (cause) {
        assertEpoch(epoch);
        return setStatus(offline(cause) ? 'offline' : 'error', offline(cause) ? 'Offline. Your encrypted copy is saved on this device.' : 'Cloud synchronization did not finish. Your encrypted local copy is retained.');
      }
    }
    function lock() { generation++; operationId++; master = ''; clear = ''; conflict = null; busy = false; status = 'locked'; error = null; emit(); }

    return Object.freeze({
      getSnapshot,
      subscribe(listener) { if (typeof listener !== 'function') throw new TypeError('Expected a listener'); listeners.add(listener); listener(getSnapshot()); return () => listeners.delete(listener); },
      lock,
      async setup(key, json) {
        return operation(async epoch => {
          if (master) throw failure('ALREADY_OPEN', 'Lock the existing private vault before setup.');
          const target = currentWorkspace(); if (!target) throw failure('WORKSPACE', 'Connect your Balance workspace before creating private records.');
          const existing = cachedRecord(await store.load(target), target); assertEpoch(epoch);
          if (existing) throw failure('LOCAL_EXISTS', 'This device already has an encrypted vault. Unlock it instead of replacing it.');
          const text = await validate(json), auth_hash = await crypto.accessHash(key), envelope = await crypto.seal(text, key, target, 1); assertEpoch(epoch);
          const response = await rpc('create', {auth_hash, envelope}); assertEpoch(epoch);
          const remote = remoteRecord(response, target);
          if (remote.key_epoch !== 1 || !sameEnvelope(remote.envelope, envelope)) throw failure('INVALID_REMOTE', 'The cloud did not confirm the new encrypted vault. Keep your saved key for recovery.');
          return acceptRemote(remote, key, epoch, 0);
        });
      },
      async unlock(key, {join = false, name = 'This device'} = {}) {
        return operation(async epoch => {
          if (master) throw failure('ALREADY_OPEN', 'Lock before changing the private key.');
          let target = currentWorkspace(), local = target ? cachedRecord(await store.load(target), target) : null, localText = null, localFailure = null, response;
          assertEpoch(epoch); record = local;
          if (target) recoveryCount = (await recoveries(target)).length;
          if (local) { try { localText = await decrypt(local, key); } catch (cause) { localFailure = cause; } }
          assertEpoch(epoch); setStatus('syncing');
          try {
            if (join) { const code = await crypto.deriveAccess(key); assertEpoch(epoch); response = await rpc('join', {code, name}); }
            else { if (!target) throw failure('WORKSPACE', 'Use your Balance key to connect this device.'); response = await rpc('pull', {}); }
          } catch (cause) {
            assertEpoch(epoch);
            if (offline(cause) && local && !localFailure) { master = key; clear = localText; return setStatus('offline', 'Offline. This device’s encrypted copy is available.'); }
            throw cause;
          }
          assertEpoch(epoch); const remote = remoteRecord(response, target);
          if (!target) { target = remote.workspace; local = cachedRecord(await store.load(target), target); record = local; recoveryCount = (await recoveries(target)).length; if (local) { try { localText = await decrypt(local, key); } catch (cause) { localFailure = cause; } } }
          assertEpoch(epoch);
          if (local && (remote.revision < local.revision || remote.key_epoch < local.key_epoch)) throw failure('REMOTE_ROLLBACK', 'The cloud returned an older encrypted revision. Your local copy is retained.');
          if (local?.pending) {
            if (localFailure) throw failure('PENDING_KEY', 'This device has unsynced records protected by its previous key. Open or export that copy before replacing it.');
            master = key; clear = localText; record = local;
            if (remote.key_epoch !== local.key_epoch) return markConflict(remote, 'key-changed');
            return reconcile(remote, epoch);
          }
          return acceptRemote(remote, key, epoch, local?.local_revision ?? 0);
        });
      },
      async read() { assertUnlocked(); return clear; },
      /** Open the previously downloaded copy without granting new server access. */
      async openLocal(key) {
        return operation(async epoch => {
          if (master) throw failure('ALREADY_OPEN', 'Lock before opening a different saved copy.');
          const target = currentWorkspace() || record?.workspace; if (!target) throw failure('NO_LOCAL', 'There is no encrypted local vault to open.');
          const local = cachedRecord(await store.load(target), target); if (!local) throw failure('NO_LOCAL', 'There is no encrypted local vault to open.');
          const text = await decrypt(local, key), copies = await recoveries(target); assertEpoch(epoch);
          record = local; master = key; clear = text; conflict = null; recoveryCount = copies.length;
          return setStatus('local', 'Opened the encrypted copy saved on this device. Cloud synchronization has not been checked.');
        });
      },
      /**
       * Explicit recovery only: caller confirms adopting the current cloud copy.
       * A previous pending local envelope is preserved atomically in a recovery
       * slot, even if its old master is no longer accepted for cloud enrollment.
       */
      async adoptCloud(newMaster, {name = 'This device'} = {}) {
        return operation(async epoch => {
          if (!store.supportsRecovery || typeof store.listRecoveries !== 'function') throw failure('RECOVERY_STORAGE', 'This storage adapter cannot preserve the previous encrypted copy.');
          const target = currentWorkspace() || record?.workspace; if (!target) throw failure('WORKSPACE', 'Reconnect your Balance workspace first.');
          const local = cachedRecord(await store.load(target), target); if (!local) throw failure('NO_LOCAL', 'There is no saved local copy to recover.');
          recoveryCount = (await recoveries(target)).length;
          const code = await crypto.deriveAccess(newMaster); assertEpoch(epoch);
          const response = await rpc('join', {code, name}); assertEpoch(epoch); const remote = remoteRecord(response, target);
          if (remote.revision < local.revision || remote.key_epoch < local.key_epoch) throw failure('REMOTE_ROLLBACK', 'The cloud returned an older encrypted revision. Your local copy is retained.');
          return acceptRemote(remote, newMaster, epoch, local.local_revision, {preservePrevious: true});
        });
      },
      async save(json) {
        return operation(async epoch => {
          assertUnlocked(); if (conflict) throw failure('CONFLICT', 'Resolve the two encrypted copies before saving another change.');
          const text = await validate(json), envelope = await crypto.seal(text, master, record.workspace, record.key_epoch); assertEpoch(epoch);
          await persist({...record, envelope, pending: true}, record.local_revision, epoch); clear = text; setStatus('pending');
          return syncInternal(epoch);
        });
      },
      async sync() { return operation(async epoch => { assertUnlocked(); return syncInternal(epoch); }); },
      async useRemote(newMaster) {
        return operation(async epoch => {
          assertUnlocked(); if (!conflict) throw failure('NO_CONFLICT', 'There is no cloud conflict to resolve.');
          if (record.pending && !store.supportsRecovery) throw failure('RECOVERY_STORAGE', 'This storage adapter cannot preserve the previous encrypted copy.');
          const expected = conflict, response = await rpc('pull', {}); assertEpoch(epoch); const remote = remoteRecord(response, record.workspace);
          if (remote.revision !== expected.revision || remote.key_epoch !== expected.key_epoch || !sameEnvelope(remote.envelope, expected.envelope)) return markConflict(remote, remote.key_epoch !== record.key_epoch ? 'key-changed' : 'changed');
          return acceptRemote(remote, newMaster || master, epoch, record.local_revision, {preservePrevious: true});
        });
      },
      async keepLocal() {
        return operation(async epoch => {
          assertUnlocked(); if (!conflict) throw failure('NO_CONFLICT', 'There is no cloud conflict to resolve.');
          const expected = conflict, response = await rpc('pull', {}); assertEpoch(epoch); const remote = remoteRecord(response, record.workspace);
          if (remote.revision !== expected.revision || remote.key_epoch !== expected.key_epoch || !sameEnvelope(remote.envelope, expected.envelope)) return markConflict(remote, remote.key_epoch !== record.key_epoch ? 'key-changed' : 'changed');
          if (remote.key_epoch !== record.key_epoch) throw failure('KEY_CHANGED', 'The cloud key changed. Export this device’s encrypted copy, then reopen with the current key.');
          await decrypt(remote, master); assertEpoch(epoch);
          const result = await rpc('push', {expected: remote.revision, expected_epoch: remote.key_epoch, envelope: clone(record.envelope)}); assertEpoch(epoch);
          return processPush(result, epoch);
        });
      },
      async rotate(newMaster) {
        return operation(async epoch => {
          assertUnlocked(); if (record.pending || conflict) throw failure('PENDING', 'Finish synchronizing before changing your Balance key.');
          const code = await crypto.deriveAccess(master), auth_hash = await crypto.accessHash(newMaster), envelope = await crypto.seal(clear, newMaster, record.workspace, record.key_epoch + 1); assertEpoch(epoch);
          if (newMaster === master) throw failure('SAME_KEY', 'Generate a new Balance key before rotating.');
          const expectedEpoch = record.key_epoch + 1;
          const result = await rpc('rotate', {code, expected: record.revision, expected_epoch: record.key_epoch, auth_hash, envelope}); assertEpoch(epoch);
          const remote = remoteRecord(result, record.workspace);
          if (result.conflict) return markConflict(remote, remote.key_epoch !== record.key_epoch ? 'key-changed' : 'changed');
          if (remote.key_epoch !== expectedEpoch || !sameEnvelope(remote.envelope, envelope)) throw failure('ROTATION_RECOVERY', 'The key change needs recovery. Keep both saved keys and reopen before continuing.');
          try { return await acceptRemote(remote, newMaster, epoch); }
          catch (cause) { assertEpoch(epoch); throw failure('ROTATION_RECOVERY', 'The cloud key changed, but this device could not finish saving. Keep your new key and reopen to recover.'); }
        });
      },
      async backup() {
        const target = record?.workspace ?? currentWorkspace(); if (!target) throw failure('NO_LOCAL', 'There is no encrypted local vault to export.');
        const local = cachedRecord(await store.load(target), target); if (!local) throw failure('NO_LOCAL', 'There is no encrypted local vault to export.');
        return {format: BACKUP_FORMAT, workspace: local.workspace, key_epoch: local.key_epoch, envelope: clone(local.envelope)};
      },
      async recoveryBackups() {
        const target = record?.workspace ?? currentWorkspace(); if (!target) return [];
        const copies = await recoveries(target); recoveryCount = copies.length; emit();
        return copies.map(({id, record: saved}) => ({id, backup: {format: BACKUP_FORMAT, workspace: saved.workspace, key_epoch: saved.key_epoch, envelope: clone(saved.envelope)}}));
      }
    });
  }
  return Object.freeze({create, indexedDBStore});
})();

if (typeof module !== 'undefined' && module.exports) module.exports = BalanceOwnerVaultClient;
