import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decryptKey, encryptKey } from '../lib/keys.ts';

test('a saved key is unreadable without the secret and its owner', () => {
  const stored = encryptKey('test-key-not-real-000000', 'user-a', 'secret-1');
  assert.ok(!stored.includes('test-key'));
  assert.notEqual(stored, encryptKey('test-key-not-real-000000', 'user-a', 'secret-1'));
  assert.equal(decryptKey(stored, 'user-a', 'secret-1'), 'test-key-not-real-000000');
  assert.equal(decryptKey(stored, 'user-b', 'secret-1'), null);
  assert.equal(decryptKey(stored, 'user-a', 'secret-2'), null);
  assert.equal(decryptKey(stored.slice(0, -2), 'user-a', 'secret-1'), null);
  assert.equal(decryptKey('junk', 'user-a', 'secret-1'), null);
});
