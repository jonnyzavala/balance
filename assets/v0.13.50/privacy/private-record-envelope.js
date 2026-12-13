/* Legacy personal-vault envelope. Requires Web Crypto in a secure context, or Node's Web Crypto. */
'use strict';

const BalancePrivateRecordEnvelope = (() => {
  const VERSION = 1;
  const SUITE = 'PBKDF2-SHA256-600000/A256GCM';
  const ITERATIONS = 600000;
  const MAX_RECORD_BYTES = 1024 * 1024;
  const TAG_BYTES = 16;
  const encoder = new TextEncoder();
  const utf8 = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});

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

  function scopeValue(scope) {
    // The integration must obtain this address from its expected owner/record, not an envelope.
    if (typeof scope !== 'string' || !/^[A-Za-z0-9_/-]{1,160}$/.test(scope)) {
      throw new TypeError('Invalid private record scope');
    }
    return scope;
  }

  function passwordBytes(passphrase) {
    if (typeof passphrase !== 'string' || passphrase.length > 1024 ||
        !passphrase.isWellFormed() || Array.from(passphrase).length < 16) {
      throw new TypeError('Passphrase must contain at least 16 valid characters');
    }
    const bytes = encoder.encode(passphrase);
    if (bytes.length > 1024) {
      bytes.fill(0);
      throw new RangeError('Passphrase exceeds 1024 UTF-8 bytes');
    }
    return bytes;
  }

  function validatePayload(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') throw new TypeError('Expected a JSON object or array');
  }

  function aad(header, scope) {
    return encoder.encode(JSON.stringify([
      'Balance private record', header.version, header.suite, header.salt, header.nonce, scope
    ]));
  }

  async function derivedKey(secret, salt, usage) {
    try {
      const seed = await globalThis.crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveKey']);
      return await globalThis.crypto.subtle.deriveKey(
        {name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS}, seed,
        {name: 'AES-GCM', length: 256}, false, [usage]
      );
    } finally {
      secret.fill(0);
    }
  }

  async function seal(jsonText, passphrase, scope) {
    scope = scopeValue(scope);
    if (typeof jsonText !== 'string' || jsonText.length > MAX_RECORD_BYTES || !jsonText.isWellFormed()) {
      throw new TypeError('Expected a bounded, valid Unicode JSON string');
    }
    const bytes = encoder.encode(jsonText);
    try {
      if (bytes.length > MAX_RECORD_BYTES) throw new RangeError('Private record exceeds 1 MiB');
      validatePayload(jsonText);
      const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
      const nonce = globalThis.crypto.getRandomValues(new Uint8Array(12));
      const header = {version: VERSION, suite: SUITE, salt: encode(salt), nonce: encode(nonce)};
      const key = await derivedKey(passwordBytes(passphrase), salt, 'encrypt');
      const ciphertext = await globalThis.crypto.subtle.encrypt(
        {name: 'AES-GCM', iv: nonce, additionalData: aad(header, scope), tagLength: 128}, key, bytes
      );
      return {...header, ciphertext: encode(new Uint8Array(ciphertext))};
    } finally {
      bytes.fill(0);
    }
  }

  async function open(envelope, passphrase, scope) {
    scope = scopeValue(scope);
    try {
      if (!envelope || typeof envelope !== 'object' ||
          Object.keys(envelope).sort().join(',') !== 'ciphertext,nonce,salt,suite,version' ||
          envelope.version !== VERSION || envelope.suite !== SUITE) throw new Error('Invalid envelope');
      const {version, suite, salt, nonce, ciphertext} = envelope;
      const encrypted = decode(ciphertext, TAG_BYTES + 2, MAX_RECORD_BYTES + TAG_BYTES);
      const iv = decode(nonce, 12, 12);
      const key = await derivedKey(passwordBytes(passphrase), decode(salt, 16, 16), 'decrypt');
      const clear = new Uint8Array(await globalThis.crypto.subtle.decrypt(
        {name: 'AES-GCM', iv, additionalData: aad({version, suite, salt, nonce}, scope), tagLength: 128},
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
      throw new Error('Private record could not be opened');
    }
  }

  return Object.freeze({seal, open});
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = BalancePrivateRecordEnvelope;
}
