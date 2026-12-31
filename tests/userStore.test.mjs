import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  findUserByPhone,
  normalizeIndianPhone,
  normalizeUserName,
  recordUserLogin,
  updateUserDetails,
} from '../src/services/userStore.ts';

test('normalizes names and Indian mobile numbers and rejects invalid values', () => {
  assert.equal(normalizeUserName('  Aarav   Shah  '), 'Aarav Shah');
  assert.deepEqual(normalizeIndianPhone('+91 98765 43210'), {
    phoneDigits: '9876543210',
    phone: '+91 98765 43210',
  });
  assert.deepEqual(normalizeIndianPhone('9876543210'), {
    phoneDigits: '9876543210',
    phone: '+91 98765 43210',
  });

  assert.throws(() => normalizeUserName('A'), /at least 2/);
  assert.throws(() => normalizeIndianPhone('12345'), /10-digit/);
});

test('persists login details, increments loginCount on repeat login, updates, and looks up by phone', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ipo-bar-users-'));
  const storePath = path.join(dir, 'users.json');
  try {
    const first = await recordUserLogin(
      { name: 'Aarav Shah', phone: '9876543210' },
      storePath
    );
    assert.equal(first.created, true);
    assert.equal(first.user.loginCount, 1);
    assert.equal(first.user.phone, '+91 98765 43210');

    const second = await recordUserLogin(
      { name: 'Aarav S.', phone: '+91 98765 43210' },
      storePath
    );
    assert.equal(second.created, false);
    assert.equal(second.user.id, first.user.id);
    assert.equal(second.user.name, 'Aarav S.');
    assert.equal(second.user.loginCount, 2);

    const updated = await updateUserDetails(
      { name: 'Aarav Patel', phone: '9876543210' },
      storePath
    );
    assert.equal(updated?.name, 'Aarav Patel');
    assert.equal(updated?.loginCount, 2);

    const found = await findUserByPhone('9876543210', storePath);
    assert.equal(found?.name, 'Aarav Patel');

    const missing = await findUserByPhone('9999999999', storePath);
    assert.equal(missing, null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
