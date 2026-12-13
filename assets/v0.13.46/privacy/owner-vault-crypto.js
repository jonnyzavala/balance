/* Owner-vault protocol v1. Master keys stay on the client; only deriveAccess()
 * may be used for enrollment. The caller owns payload validation, authorization,
 * key retention, recovery and revision checks. Requires Web Crypto over HTTPS. */
'use strict';

const BalanceOwnerVaultCrypto = (() => {
  const VERSION = 1;
  const SUITE = 'HKDF-SHA256/A256GCM';
  const PREFIX = 'balance1-';
  const MAX_RECORD_BYTES = 1024 * 1024;
  const TAG_BYTES = 16;
  const encoder = new TextEncoder();
  const utf8 = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
  const salt = encoder.encode('Balance owner vault/HKDF-SHA256/v1');
  const accessInfo = encoder.encode(JSON.stringify(['Balance owner vault', VERSION, 'enrollment']));

  const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');

  function masterBytes(master) {
    if (typeof master !== 'string' || !/^balance1-[0-9a-f]{64}$/.test(master)) {
      throw new TypeError('A valid Balance master key is required');
    }
    return Uint8Array.from(master.slice(PREFIX.length).match(/../g), value => parseInt(value, 16));
  }

  function workspaceValue(workspace) {
    // Obtain this identifier from the authenticated workspace, never the envelope.
    if (typeof workspace !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(workspace)) {
      throw new TypeError('A valid workspace is required');
    }
    return workspace;
  }

  function epochValue(keyEpoch) {
    if (!Number.isSafeInteger(keyEpoch) || keyEpoch < 1) throw new TypeError('A valid key epoch is required');
    return keyEpoch;
  }

  function encode(bytes) {
    let raw = '';
    for (let i = 0; i < bytes.length; i += 8192) {
      raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decode(value, min, max) {
    if (typeof value !== 'string' || value.length > Math.ceil(max * 4 / 3) ||
        !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid envelope bytes');
    const raw = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(raw, ch => ch.charCodeAt(0));
    if (bytes.length < min || bytes.length > max || encode(bytes) !== value) {
      throw new Error('Invalid envelope bytes');
    }
    return bytes;
  }

  function validatePayload(text) {
    let parsed;
    try { parsed = JSON.parse(text); } catch { throw new TypeError('Vault payload must be a JSON object'); }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new TypeError('Vault payload must be a JSON object');
    }
  }

  async function seedKey(master) {
    const bytes = masterBytes(master);
    try {
      return await globalThis.crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveBits', 'deriveKey']);
    } finally {
      bytes.fill(0);
    }
  }

  async function encryptionKey(master, workspace, keyEpoch, usage) {
    const seed = await seedKey(master);
    const info = encoder.encode(JSON.stringify(['Balance owner vault', VERSION, 'encryption', workspace, keyEpoch]));
    return globalThis.crypto.subtle.deriveKey(
      {name: 'HKDF', hash: 'SHA-256', salt, info}, seed,
      {name: 'AES-GCM', length: 256}, false, [usage]
    );
  }

  function aad(header, workspace, keyEpoch) {
    return encoder.encode(JSON.stringify([
      'Balance owner vault', header.version, header.suite, header.nonce, workspace, keyEpoch
    ]));
  }

  function generateMasterKey() {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
    try { return PREFIX + hex(bytes); } finally { bytes.fill(0); }
  }

  async function deriveAccess(master) {
    const seed = await seedKey(master);
    const bytes = new Uint8Array(await globalThis.crypto.subtle.deriveBits(
      {name: 'HKDF', hash: 'SHA-256', salt, info: accessInfo}, seed, 256
    ));
    try { return hex(bytes); } finally { bytes.fill(0); }
  }

  async function accessHash(master) {
    const bytes = encoder.encode(await deriveAccess(master));
    try {
      return hex(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes)));
    } finally {
      bytes.fill(0);
    }
  }

  async function seal(jsonText, master, workspace, keyEpoch = 1) {
    workspace = workspaceValue(workspace);
    keyEpoch = epochValue(keyEpoch);
    if (typeof jsonText !== 'string' || jsonText.length > MAX_RECORD_BYTES || !jsonText.isWellFormed()) {
      throw new TypeError('Vault payload must be bounded, valid Unicode JSON');
    }
    const bytes = encoder.encode(jsonText);
    try {
      if (bytes.length > MAX_RECORD_BYTES) throw new RangeError('Vault payload exceeds 1 MiB');
      validatePayload(jsonText);
      const key = await encryptionKey(master, workspace, keyEpoch, 'encrypt');
      const nonce = globalThis.crypto.getRandomValues(new Uint8Array(12));
      const header = {version: VERSION, suite: SUITE, nonce: encode(nonce)};
      const encrypted = new Uint8Array(await globalThis.crypto.subtle.encrypt(
        {name: 'AES-GCM', iv: nonce, additionalData: aad(header, workspace, keyEpoch), tagLength: 128}, key, bytes
      ));
      try { return {...header, ciphertext: encode(encrypted)}; } finally { encrypted.fill(0); }
    } finally {
      bytes.fill(0);
    }
  }

  async function open(envelope, master, workspace, keyEpoch = 1) {
    try {
      workspace = workspaceValue(workspace);
      keyEpoch = epochValue(keyEpoch);
      if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope) ||
          Reflect.ownKeys(envelope).some(key => typeof key !== 'string') ||
          Object.getOwnPropertyNames(envelope).sort().join(',') !== 'ciphertext,nonce,suite,version' ||
          Object.values(Object.getOwnPropertyDescriptors(envelope)).some(item => !('value' in item)) ||
          envelope.version !== VERSION || envelope.suite !== SUITE) throw new Error('Invalid envelope');
      const {version, suite, nonce, ciphertext} = envelope;
      const encrypted = decode(ciphertext, TAG_BYTES + 2, MAX_RECORD_BYTES + TAG_BYTES);
      const iv = decode(nonce, 12, 12);
      const key = await encryptionKey(master, workspace, keyEpoch, 'decrypt');
      const clear = new Uint8Array(await globalThis.crypto.subtle.decrypt(
        {name: 'AES-GCM', iv, additionalData: aad({version, suite, nonce}, workspace, keyEpoch), tagLength: 128},
        key, encrypted
      ));
      try {
        const text = utf8.decode(clear);
        validatePayload(text);
        return text;
      } finally {
        clear.fill(0);
      }
    } catch {
      // Do not echo ciphertext, user content, key material or authentication details.
      throw new Error('Private vault could not be opened');
    }
  }

  return Object.freeze({generateMasterKey, deriveAccess, accessHash, seal, open});
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = BalanceOwnerVaultCrypto;
}
