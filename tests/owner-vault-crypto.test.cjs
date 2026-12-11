'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {hkdfSync, createCipheriv, createDecipheriv, createHash} = require('node:crypto');
const vault = require('../privacy/owner-vault-crypto.js');

// Fixed protocol vectors are fictional test material, never operational keys.
const seed = Buffer.from(Array.from({length: 32}, (_, i) => i));
const master = 'balance1-' + seed.toString('hex');
const workspace = '11111111-1111-4111-8111-111111111111';
const otherWorkspace = '22222222-2222-4222-8222-222222222222';
const sample = JSON.stringify({note: 'FICTIONAL SILVER FERN 🌿 café\nsecond line', ratings: {energy: 0, mood: null}});
const failure = {message: 'Private vault could not be opened'};
const mutate = value => (value[0] === 'A' ? 'B' : 'A') + value.slice(1);

function nativeKey(keyEpoch = 1) {
  return Buffer.from(hkdfSync('sha256', seed, 'Balance owner vault/HKDF-SHA256/v1',
    JSON.stringify(['Balance owner vault', 1, 'encryption', workspace, keyEpoch]), 32));
}

function nativeAad(envelope, keyEpoch = 1) {
  return Buffer.from(JSON.stringify([
    'Balance owner vault', envelope.version, envelope.suite, envelope.nonce, workspace, keyEpoch
  ]));
}

function nativeSeal(bytes) {
  const iv = Buffer.alloc(12, 7); // Synthetic fixed nonce, different test-only operation.
  const envelope = {version: 1, suite: 'HKDF-SHA256/A256GCM', nonce: iv.toString('base64url')};
  const cipher = createCipheriv('aes-256-gcm', nativeKey(), iv);
  cipher.setAAD(nativeAad(envelope));
  envelope.ciphertext = Buffer.concat([cipher.update(bytes), cipher.final(), cipher.getAuthTag()]).toString('base64url');
  return envelope;
}

test('generated master keys have their own format and cannot be mistaken for legacy pairing codes', () => {
  const generated = Array.from({length: 16}, () => vault.generateMasterKey());
  assert.equal(new Set(generated).size, generated.length);
  for (const value of generated) {
    assert.match(value, /^balance1-[0-9a-f]{64}$/);
    assert.doesNotMatch(value, /^[0-9a-f]{64}$/);
  }
  assert.equal(Object.isFrozen(vault), true);
});

test('enrollment derivation matches a fixed independent HKDF vector and the database hash contract', async () => {
  const expected = '7b3ae4c6be3301b21c20d9125d6d672b6e3144e8a739d3b8db110e1ca1711d06';
  const expectedHash = '965f2a6993b0c8c002f4e928a3f4cfda72c4cb358c8409cee982a2a231ad3819';
  assert.equal(await vault.deriveAccess(master), expected);
  assert.equal(await vault.deriveAccess(master), expected);
  assert.equal(await vault.accessHash(master), expectedHash);
  assert.equal(createHash('sha256').update(expected, 'utf8').digest('hex'), expectedHash);
  assert.notEqual(expected, master.slice('balance1-'.length));
  assert.notEqual(expected, nativeKey().toString('hex'));
});

test('vault ciphertext round trips Unicode, hides content and credentials, and uses fresh nonces', async () => {
  const first = await vault.seal(sample, master, workspace, 1);
  const second = await vault.seal(sample, master, workspace, 1);
  assert.deepEqual(Object.keys(first).sort(), ['ciphertext', 'nonce', 'suite', 'version']);
  assert.match(first.nonce, /^[A-Za-z0-9_-]{16}$/);
  assert.notEqual(first.nonce, second.nonce);
  assert.notEqual(first.ciphertext, second.ciphertext);
  const serialized = JSON.stringify(first);
  assert.doesNotMatch(serialized, /SILVER|ratings|energy|mood|balance1-|11111111/);
  assert.equal(serialized.includes(await vault.deriveAccess(master)), false);
  assert.equal(await vault.open(JSON.parse(serialized), master, workspace, 1), sample);
});

test('Web Crypto ciphertext interoperates with independent Node AES-GCM and authenticated epoch', async () => {
  const envelope = await vault.seal(sample, master, workspace, 4);
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', nativeKey(4), Buffer.from(envelope.nonce, 'base64url'));
  decipher.setAAD(nativeAad(envelope, 4));
  decipher.setAuthTag(ciphertext.subarray(-16));
  assert.equal(Buffer.concat([decipher.update(ciphertext.subarray(0, -16)), decipher.final()]).toString('utf8'), sample);
});

test('wrong master, enrollment-only credential, workspace and key epoch cannot open a vault', async () => {
  const envelope = await vault.seal(sample, master, workspace, 2);
  await assert.rejects(vault.open(envelope, vault.generateMasterKey(), workspace, 2), failure);
  await assert.rejects(vault.open(envelope, 'balance1-' + await vault.deriveAccess(master), workspace, 2), failure);
  await assert.rejects(vault.open(envelope, master, otherWorkspace, 2), failure);
  await assert.rejects(vault.open(envelope, master, workspace, 1), failure);
  await assert.rejects(vault.open(envelope, master, workspace, 3), failure);
  assert.equal(await vault.open(envelope, master, workspace, 2), sample);
});

test('all changed header fields, ciphertext, unrecognized fields and legacy envelopes fail closed', async () => {
  const envelope = await vault.seal(sample, master, workspace);
  const variants = [
    {...envelope, version: 2}, {...envelope, version: '1'}, {...envelope, suite: 'AES-GCM'},
    {...envelope, nonce: mutate(envelope.nonce)}, {...envelope, ciphertext: mutate(envelope.ciphertext)},
    {...envelope, salt: 'AAAAAAAAAAAAAAAAAAAAAA'}, {...envelope, workspace},
    {...envelope, keyEpoch: 1}, {...envelope, ciphertext: envelope.ciphertext.slice(1)},
    {...envelope, [Symbol('extra')]: true}, null, [], 'not an envelope'
  ];
  for (const variant of variants) await assert.rejects(vault.open(variant, master, workspace), failure);
  const getter = {...envelope};
  Object.defineProperty(getter, 'nonce', {get() { throw new Error('Sensitive getter must not run'); }});
  await assert.rejects(vault.open(getter, master, workspace), failure);
});

test('noncanonical base64, padding, oversized data and invalid nonce lengths are rejected', async () => {
  const envelope = await vault.seal('{"x":0}', master, workspace);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const last = alphabet.indexOf(envelope.ciphertext.at(-1));
  const alias = envelope.ciphertext.slice(0, -1) + alphabet[last + 1];
  assert.equal(Buffer.from(alias, 'base64url').toString('hex'), Buffer.from(envelope.ciphertext, 'base64url').toString('hex'));
  for (const variant of [
    {...envelope, ciphertext: alias}, {...envelope, ciphertext: envelope.ciphertext + '='},
    {...envelope, ciphertext: envelope.ciphertext + '\n'}, {...envelope, ciphertext: 'A'.repeat(1500000)},
    {...envelope, ciphertext: 'AA'}, {...envelope, nonce: envelope.nonce + 'AA'},
    {...envelope, nonce: envelope.nonce.slice(1)}, {...envelope, nonce: '*'.repeat(16)}
  ]) await assert.rejects(vault.open(variant, master, workspace), failure);
});

test('legacy keys and malformed key/workspace/epoch inputs cannot silently change protocol', async () => {
  for (const value of [master.slice(9), master.toUpperCase(), ' '+master, master+' ', master.slice(0, -1), null, 123]) {
    await assert.rejects(vault.deriveAccess(value), /valid Balance master key/);
    await assert.rejects(vault.seal('{}', value, workspace), /valid Balance master key/);
  }
  for (const value of [workspace.toUpperCase().replace('1', 'A'), 'other-owner', '', null]) {
    await assert.rejects(vault.seal('{}', master, value), /valid workspace/);
  }
  for (const value of [0, -1, 1.5, '1', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(vault.seal('{}', master, workspace, value), /valid key epoch/);
  }
});

test('bounded JSON object validation never echoes malformed payload contents', async () => {
  for (const value of ['null', 'true', '42', '[]', '"text"', 'SENSITIVE INVALID JSON', '{"note":"\ud800"}']) {
    await assert.rejects(vault.seal(value, master, workspace), error => {
      assert.doesNotMatch(error.message, /SENSITIVE|INVALID JSON|note/);
      return /Vault payload/.test(error.message);
    });
  }
  await assert.rejects(vault.seal(JSON.stringify({note: 'é'.repeat(530000)}), master, workspace), /1 MiB/);
  const largest = JSON.stringify({note: 'x'.repeat(1024 * 1024 - 11)});
  assert.equal(Buffer.byteLength(largest), 1024 * 1024);
  const envelope = await vault.seal(largest, master, workspace);
  assert.equal(await vault.open(envelope, master, workspace), largest);
  await assert.rejects(vault.seal(largest + ' ', master, workspace), /bounded/);
});

test('authenticated malformed JSON and invalid UTF-8 are still rejected after decryption', async () => {
  for (const bytes of [Buffer.from('null'), Buffer.from('[]'), Buffer.from('SECRET INVALID JSON'), Buffer.from([0xc3, 0x28])]) {
    await assert.rejects(vault.open(nativeSeal(bytes), master, workspace), failure);
  }
});
