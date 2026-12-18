import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  normalizeUsername,
  validateAccountCreation,
  validateLoginInput,
  verifyCredentials,
  verifyPassword,
  type StoredAccount,
} from './authLogic';

test('normalizeUsername trims and lowercases', () => {
  assert.equal(normalizeUsername('  SiddhiAdmin  '), 'siddhiadmin');
});

test('validateAccountCreation enforces length and password match', () => {
  assert.equal(validateAccountCreation('a', '1234', '1234'), 'Username must be at least 2 characters.');
  assert.equal(validateAccountCreation('admin', '123', '123'), 'Password must be at least 4 characters.');
  assert.equal(validateAccountCreation('admin', '1234', '5678'), 'Passwords do not match.');
  assert.equal(validateAccountCreation('admin', '1234', '1234'), null);
});

test('validateLoginInput requires both fields', () => {
  assert.equal(validateLoginInput('   ', '1234'), 'Please enter your username.');
  assert.equal(validateLoginInput('admin', ''), 'Please enter your password.');
  assert.equal(validateLoginInput('admin', '1234'), null);
});

test('hashPassword and verifyPassword round-trip correctly', async () => {
  const hash = await hashPassword('royal-secret-99');
  assert.equal(await verifyPassword('royal-secret-99', hash), true);
  assert.equal(await verifyPassword('wrong-secret', hash), false);
});

test('verifyCredentials matches username case-insensitively and checks password', async () => {
  const hash = await hashPassword('pomegranate2026');
  const account: StoredAccount = {
    username: 'SiddhiConsultant',
    passwordHash: hash,
    createdAt: 1700000000000,
  };

  assert.equal(await verifyCredentials(account, 'siddhiconsultant', 'pomegranate2026'), true);
  assert.equal(await verifyCredentials(account, 'SiddhiConsultant', 'badpass'), false);
  assert.equal(await verifyCredentials(account, 'other', 'pomegranate2026'), false);
  assert.equal(await verifyCredentials(null, 'SiddhiConsultant', 'pomegranate2026'), false);
});
