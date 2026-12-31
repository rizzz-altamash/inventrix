import { validNewPassword } from '../../lib/passwordPolicy.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destination, signInMessage, registrationDetails, verificationToken } from '../../lib/authNavigation.js';

test('unselected memberships must choose an organization before loading inventory', () => {
  assert.equal(destination(), '/auth/signin');
  assert.equal(destination({ id: 'legacy' }), '/auth/signin');
  const member = { id: 'member', organizationAccount: true };
  assert.equal(destination(member), '/auth/select-organization');
  assert.equal(destination({ ...member, organizationId: 'selected' }), '/dashboard');
});

test('signin exposes only known messages', () => {
  assert.match(signInMessage('Awaiting administrator approval'), /approve/);
  assert.match(signInMessage('Email verification required'), /Verify/);
  assert.doesNotMatch(signInMessage('private internal message'), /private/);
});

test('only a complete verification fragment is accepted', () => {
  const token = 'a'.repeat(64);
  assert.equal(verificationToken('#token=' + token), token);
  for (const value of ['?token=' + token, '#token=bad', '#token=' + token + '&other=value']) {
    assert.equal(verificationToken(value), '');
  }
});

test('registration sends only the fields for the selected mode', () => {
  const account = { name: 'Test', email: 'test@example.invalid', password: 'fixture12345' };
  const form = { ...account, confirm: account.password, organizationName: 'Shop', joinCode: 'code',
    department: 'Sales', reuse: 'on', role: 'admin' };
  assert.deepEqual(registrationDetails(form, true).body, {
    ...account, mode: 'create_organization', organizationName: 'Shop', businessEmail: account.email
  });
  assert.deepEqual(registrationDetails(form, false).body, {
    ...account, mode: 'join_organization', joinCode: 'code', department: 'Sales'
  });
  assert.ok(registrationDetails({ ...form, confirm: 'different' }, true).error);
  const password = String.fromCodePoint(0x1f642).repeat(19);
  assert.ok(registrationDetails({ ...form, password, confirm: password }, true).error);
});

test('X1-009 shared password policy uses Unicode characters and UTF-8 byte limits', () => {
  assert.equal(validNewPassword('a1' + 'x'.repeat(10)), true);
  assert.equal(validNewPassword('a1' + 'x'.repeat(9)), false);
  assert.equal(validNewPassword('a1' + String.fromCharCode(233).repeat(35)), true);
  assert.equal(validNewPassword('a12' + String.fromCharCode(233).repeat(35)), false);
});
