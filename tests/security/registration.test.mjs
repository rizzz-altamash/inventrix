import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import bcrypt from 'bcryptjs';
import User from '../../models/User.js';
import Organization from '../../models/Organization.js';
import Membership from '../../models/Membership.js';
import { deriveJoinCode, generateJoinCode, hashJoinCode } from '../../lib/organizationCode.js';
import { handleRegistration } from '../../lib/registration.js';
import { issueToken, tokenDigest } from '../../lib/emailVerification.js';

// Node runs this file in a separate process. No environment file or external service is used.
process.env.ORGANIZATION_ONBOARDING_ENABLED = 'true';
process.env.NEXTAUTH_SECRET = 'isolated-test-secret';
process.env.NEXTAUTH_URL = 'https://example.invalid';
const email = 'owner@example.invalid';
const password = 'fixture-only1';
test('X1-009 signup rejects short and single-class passwords and foreign origins', async () => {
  for (const weak of ['Short123', 'abcdefghijkl', '123456789012', 'A1' + 'x'.repeat(71)])
    assert.equal((await call('register', { ...owner, password: weak })).status, 400);
  const foreign = new Request('https://example.invalid', { method: 'POST',
    headers: { origin: 'https://other.invalid', 'content-type': 'application/json' },
    body: JSON.stringify(owner) });
  assert.equal((await handleRegistration('register', foreign, assert.fail)).status, 403);
});

const owner = { mode: 'create_organization', email, password, name: 'Owner',
  organizationName: 'Corner Shop', businessEmail: email };
const code = generateJoinCode();
const staff = { mode: 'join_organization', email, password, name: 'Employee', joinCode: code };
const id = new mongoose.Types.ObjectId();
const orgId = new mongoose.Types.ObjectId();
const call = (action, data) => handleRegistration(action,
  new Request('https://example.invalid', {
    method: 'POST', headers: { origin: process.env.NEXTAUTH_URL, 'content-type': 'application/json' }, body: JSON.stringify(data)
  }), async () => {});

let account, deliveries, organizations, members, smtpFailure, insertFailure, attempts;
let fixtureHash, beforeSend;
beforeEach(async t => {
  fixtureHash ??= await bcrypt.hash(password, 4);
  account = null;
  deliveries = [];
  beforeSend = undefined;
  organizations = [];
  members = [];
  smtpFailure = insertFailure = false;
  attempts = new Map();
  t.mock.method(nodemailer, 'createTransport', () => ({
    async sendMail(message) {
      if (beforeSend) await beforeSend();
      if (smtpFailure) throw new Error('private diagnostic');
      deliveries.push(message);
      return { accepted: [message.to.address] };
    }
  }));
  t.mock.method(mongoose.models.AuthBucket.collection, 'findOneAndUpdate', async (query, update) => {
    const count = attempts.get(query._id) ?? 0;
    if (count >= query.count.$lt) throw Object.assign(new Error(), { code: 11000 });
    attempts.set(query._id, count + update.$inc.count);
    return null;
  });
  const matches = query => account && !account.emailVerified &&
    account.onboarding.tokenHash === query['onboarding.tokenHash'] &&
    account.onboarding.expiresAt > query['onboarding.expiresAt'].$gt;
  t.mock.method(User.collection, 'findOne', async query => matches(query) ? account : null);
  t.mock.method(User.collection, 'findOneAndUpdate', async (query, update, options) => {
    if (options.upsert) {
      if (account) throw Object.assign(new Error(), { code: 11000 });
      account = { _id: id, ...update.$set };
      return null;
    }
    if (!matches(query)) return null;
    assert.equal(options.session.fixture, true);
    assert.equal(options.projection.onboarding, 1);
    const prior = account;
    account = { ...prior, ...update.$set };
    for (const field in update.$unset) delete account[field];
    return prior;
  });
  t.mock.method(User.collection, 'updateOne', async (query, update) => {
    if (!account || account.emailVerified ||
        (query['onboarding.sentAt'] && account.onboarding.sentAt > query['onboarding.sentAt'].$lte) ||
        (query['onboarding.resendHash'] && account.onboarding.resendHash !== query['onboarding.resendHash']))
      return { modifiedCount: 0 };
    if (update.$unset) delete account.onboarding.resendHash;
    for (const [path, value] of Object.entries(update.$set ?? {})) account.onboarding[path.split('.')[1]] = value;
    return { modifiedCount: 1 };
  });
  for (const method of ['findOne', 'findOneAndUpdate']) t.mock.method(Organization.collection, method, async query =>
    query.joinCodeHash === hashJoinCode(code) && query.status === 'active' &&
    query['settings.allowJoinRequests'] ? { _id: orgId } : null);
  t.mock.method(Organization.collection, 'insertOne', async (doc, options) => {
    assert.ok(options.session.fixture);
    organizations.push(doc);
    return { insertedId: doc._id };
  });
  t.mock.method(Membership.collection, 'distinct', async () => [orgId]);
  t.mock.method(User.collection, 'find', () => ({ toArray: async () => [{ email: 'admin@example.invalid' }] }));
  t.mock.method(Membership.collection, 'insertOne', async (doc, options) => {
    assert.ok(options.session.fixture);
    if (insertFailure) throw new Error('fixture failure');
    members.push(doc);
    return { insertedId: doc._id };
  });
  t.mock.method(mongoose.connection, 'transaction', async task => {
    const prior = account;
    const length = organizations.length;
    try { return await task({ fixture: true }); }
    catch (error) {
      account = prior;
      organizations.length = length;
      throw error;
    }
  });
});

function pending(data = owner) {
  const { token, fields } = issueToken();
  account = { _id: id, emailVerified: false, password: fixtureHash,
    onboarding: { mode: data.mode, organizationName: data.organizationName, businessEmail: data.businessEmail,
      joinCodeHash: hashJoinCode(data.joinCode), ...fields } };
  return token;
}

test('staged registration rejects writes until explicitly enabled', async () => {
  process.env.ORGANIZATION_ONBOARDING_ENABLED = 'false';
  try {
    assert.equal((await call('register', owner)).status, 503);
    assert.equal(attempts.size, 0);
    assert.equal(account, null);
    assert.equal(deliveries.length, 0);
  } finally {
    process.env.ORGANIZATION_ONBOARDING_ENABLED = 'true';
  }
});

test('a rotated joining code cannot complete a stale staff request', async () => {
  const token = pending(staff);
  account.onboarding.joinCodeHash = hashJoinCode(generateJoinCode());
  assert.equal((await call('verify', { token, password })).status, 400);
  assert.equal(account.emailVerified, false);
  assert.equal(members.length, 0);
});

test('registration stores only digests, sends one link and handles duplicate email safely', async () => {
  const response = await call('register', owner);
  assert.equal(response.status, 202);
  assert.equal(account.emailVerified, false);
  assert.equal(account.organizationAccount, true);
  assert.deepEqual(account.permissions, []);
  const token = deliveries[0].html.match(/#token=([0-9a-f]{64})/)[1];
  assert.equal(account.onboarding.tokenHash, tokenDigest(token));
  assert.ok(await bcrypt.compare(password, account.password));
  const duplicate = await call('register', owner);
  assert.deepEqual(await response.json(), await duplicate.json());
  assert.equal(deliveries.length, 1);
  assert.equal(organizations.length, 0);
});

test('strict inputs reject privilege fields, invalid codes and missing modes', async () => {
  for (const body of [{ ...staff, role: 'admin' }, { ...owner, permissions: [] },
    { ...staff, joinCode: generateJoinCode() }, { email, password }]) {
    assert.equal((await call('register', body)).status, 400);
  }
  assert.equal(account, null);
});

test('owner confirmation issues exactly one admin membership and a one-time join code', async () => {
  const token = pending();
  const result = await call('verify', { token, password });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  const { joinCode } = await result.json();
  const org = organizations[0];
  assert.equal(hashJoinCode(joinCode), org.joinCodeHash);
  assert.equal(joinCode, deriveJoinCode(org._id, org.joinCodeSeed));
  assert.ok(!JSON.stringify(org).includes(joinCode));
  assert.equal(account.emailVerified, true);
  assert.equal(account.onboarding, undefined);
  assert.equal(members[0].role, 'admin');
  assert.equal(members[0].status, 'approved');
  assert.ok(members[0].organizationId.equals(organizations[0]._id));
  assert.equal((await call('verify', { token, password })).status, 400);
  assert.equal(members.length, 1);
});

test('staff verification produces only pending membership for the matching organization', async () => {
  assert.equal((await call('register', staff)).status, 202);
  assert.equal(account.onboarding.joinCodeHash, hashJoinCode(code));
  const token = deliveries[0].html.match(/#token=([0-9a-f]{64})/)[1];
  assert.equal((await call('verify', { token, password })).status, 200);
  assert.equal(deliveries.length, 2);
  assert.equal(deliveries[1].to.address, 'admin@example.invalid');
  assert.match(deliveries[1].html, /example.invalid\/team/);
  assert.equal(organizations.length, 0);
  assert.equal(members[0].role, 'staff');
  assert.equal(members[0].status, 'pending');
  assert.ok(members[0].organizationId.equals(orgId));
});

test('invalid, expired and wrong-password attempts cannot claim a registration', async () => {
  const token = pending();
  assert.equal((await call('verify', { token: '0'.repeat(64), password })).status, 400);
  assert.equal((await call('verify', { token, password: 'wrong-password' })).status, 400);
  account.onboarding.expiresAt = new Date(0);
  assert.equal((await call('verify', { token, password })).status, 400);
  assert.equal(account.emailVerified, false);
});

test('resend respects cooldown, rotates the digest and limits attempts', async () => {
  const token = pending();
  await call('resend', { email });
  assert.equal(deliveries.length, 0);
  account.onboarding.sentAt = new Date(0);
  await call('resend', { email });
  assert.equal(deliveries.length, 1);
  assert.equal((await call('verify', { token, password })).status, 400);
  for (let i = 0; i < 3; i++) await call('resend', { email });
  assert.equal((await call('resend', { email })).status, 429);
});

test('a timed-out resend cannot revoke or later replace the usable original', async t => {
  t.mock.method(console, 'error', () => {});
  const token = pending();
  account.onboarding.sentAt = new Date(0);
  const started = Promise.withResolvers(), finish = Promise.withResolvers();
  beforeSend = () => { started.resolve(); return finish.promise; };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const request = call('resend', { email });
  await started.promise;
  t.mock.timers.tick(12_000);
  assert.equal((await request).status, 202);
  t.mock.timers.reset();
  finish.resolve();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(account.onboarding.tokenHash, tokenDigest(token));
  beforeSend = undefined;
  assert.equal((await call('verify', { token, password })).status, 200);
});

test('expired verification can be replaced by resend without reviving the old link', async () => {
  const token = pending();
  account.onboarding.expiresAt = account.onboarding.sentAt = new Date(0);
  assert.equal((await call('verify', { token, password })).status, 400);
  assert.equal((await call('resend', { email })).status, 202);
  const fresh = deliveries[0].html.match(/#token=([0-9a-f]{64})/)[1];
  assert.equal((await call('verify', { token, password })).status, 400);
  assert.equal((await call('verify', { token: fresh, password })).status, 200);
});

test('provisioning failure aborts the transaction and allows retry', async t => {
  const log = t.mock.method(console, 'error', () => {});
  insertFailure = true;
  const token = pending();
  assert.equal((await call('verify', { token, password })).status, 503);
  assert.equal(account.emailVerified, false);
  assert.equal(organizations.length, 0);
  assert.equal(log.mock.callCount(), 1);
  insertFailure = false;
  assert.equal((await call('verify', { token, password })).status, 200);
});

test('SMTP failure is redacted and leaves a recoverable registration', async t => {
  const log = t.mock.method(console, 'error', () => {});
  smtpFailure = true;
  pending();
  account.onboarding.sentAt = new Date(0);
  const response = await call('resend', { email });
  assert.equal(response.status, 202);
  assert.equal(log.mock.callCount(), 1);
  assert.doesNotMatch(await response.text() + JSON.stringify(log.mock.calls[0].arguments), /private diagnostic/);
  assert.equal(account.emailVerified, false);
});
