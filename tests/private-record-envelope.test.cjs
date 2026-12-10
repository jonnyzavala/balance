'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const envelope = require('../privacy/private-record-envelope.js');
const fakePassphrase = 'fictional-passphrase-for-tests-only';
const scope = 'test-owner/test-record-1';
const sample = JSON.stringify({note: 'FICTIONAL BLUE ORCHID 🌱', energy: 0, mood: null});
const mutate = value => (value[0] === 'A' ? 'B' : 'A') + value.slice(1);

test('synthetic record round trips with independent salt and nonce every time', async () => {
  const first = await envelope.seal(sample, fakePassphrase, scope);
  const second = await envelope.seal(sample, fakePassphrase, scope);
  const serialized = JSON.stringify(first);
  assert.doesNotMatch(serialized, /ORCHID|energy|mood|test-owner|fictional-passphrase/);
  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.nonce, second.nonce);
  assert.notEqual(first.ciphertext, second.ciphertext);
  assert.equal(await envelope.open(JSON.parse(serialized), fakePassphrase, scope), sample);
});

test('rejects wrong passphrase, cross-record swap, and all changed envelope fields', async () => {
  const sealed = await envelope.seal(sample, fakePassphrase, scope);
  const error = /Private record could not be opened/;
  await assert.rejects(envelope.open(sealed, 'another-fake-test-passphrase', scope), error);
  await assert.rejects(envelope.open(sealed, fakePassphrase, 'test-owner/test-record-2'), error);
  for (const field of ['salt', 'nonce', 'ciphertext']) {
    await assert.rejects(envelope.open({...sealed, [field]: mutate(sealed[field])}, fakePassphrase, scope), error);
  }
  for (const changed of [
    {...sealed, version: 2},
    {...sealed, suite: 'different'},
    {...sealed, iterations: 2000000000},
    {...sealed, ciphertext: sealed.ciphertext + '='},
    {...sealed, ciphertext: 'A'.repeat(1500000)}
  ]) {
    await assert.rejects(envelope.open(changed, fakePassphrase, scope), error);
  }
});

test('rejects invalid plaintext, scope, and passphrase before encryption', async () => {
  await assert.rejects(envelope.seal('42', fakePassphrase, scope), /JSON object or array/);
  await assert.rejects(envelope.seal('not JSON', fakePassphrase, scope), SyntaxError);
  await assert.rejects(envelope.seal(JSON.stringify(['é'.repeat(530000)]), fakePassphrase, scope), /1 MiB/);
  await assert.rejects(envelope.seal('{}', 'short', scope), /at least 16/);
  await assert.rejects(envelope.seal('{}', '🔒'.repeat(300), scope), /1024 UTF-8 bytes/);
  await assert.rejects(envelope.seal('{}', fakePassphrase, 'scope with spaces'), /scope/);
});
