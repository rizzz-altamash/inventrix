import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { startReplica } from './replica.mjs';
import User from '../../models/User.js';
import { recordLogin } from '../../lib/loginAttempts.js';
import { recover } from '../../lib/passwordRecovery.js';
import { demoOrganizations } from '../../lib/demoAccounts.js';
import { tokenDigest } from '../../lib/emailVerification.js';
import { startSelection, membershipSession } from '../../lib/membershipSession.js';

test('lockout and password recovery on a disposable replica', async t => {
  const stop = await startReplica();
  t.after(stop);
  const origin = 'https://fixture.invalid';
  process.env.NEXTAUTH_URL = origin;
  process.env.ORGANIZATION_ONBOARDING_ENABLED = 'true';
  const sent = [];
  let deliver = async message => { sent.push(message); return { accepted: [message.to.address] }; };
  t.mock.method(nodemailer, 'createTransport', () => ({ sendMail: message => deliver(message) }));
  const email = 'owner@example.invalid';
  const fields = { name: 'Fixture', password: await bcrypt.hash(randomUUID(), 4), isActive: true,
    emailVerified: true, organizationAccount: true };
  const account = await User.create({ ...fields, email });
  const fresh = () => User.findById(account._id);
  const db = mongoose.connection.db;
  const { insertedId: organizationId } = await db.collection('organizations').insertOne({ status: 'active' });
  await db.collection('memberships').insertOne({
    userId: account._id, organizationId, role: 'admin', status: 'approved', permissions: []
  });
  const post = (action, body, source = origin) => recover(action, new Request(origin + '/api/auth/' + action, {
    method: 'POST', headers: { origin: source, 'content-type': 'application/json' }, body: JSON.stringify(body)
  }), async () => {});
  const request = email => post('forgot', { email });
  const tokenFromMail = () => sent.at(-1).html.match(/#token=([a-f0-9]{64})/)[1];
  const password = 'New fixture 1234';
  const reset = (token, changes = {}) => post('reset', { token, password, confirm: password, ...changes });

  await t.test('parallel failures stop at five, lock expires and success clears failures', async () => {
    const accepted = await Promise.all(Array.from({ length: 10 }, () => recordLogin(User, account, false)));
    assert.equal(accepted.filter(Boolean).length, 5);
    const locked = await fresh();
    assert.equal(locked.loginAttempts, 5);
    assert.ok(Math.abs(locked.lockUntil - Date.now() - 900000) < 10000);
    assert.equal(await recordLogin(User, account, true), false);
    await User.updateOne({ _id: account._id }, { lockUntil: new Date(0) });
    assert.ok(await recordLogin(User, account, false));
    assert.equal((await fresh()).loginAttempts, 1);
    assert.equal((await fresh()).lockUntil, undefined);
    assert.ok(await recordLogin(User, account, true));
    assert.equal((await fresh()).loginAttempts, 0);
  });

  await t.test('same public response for unknown, demo and ineligible accounts, no delivery', async () => {
    for (const address of [demoOrganizations[0].accounts[0].email, 'shared@example.invalid']) {
      await User.create({ ...fields, email: address, demoOrganizationId: organizationId });
      assert.equal((await request(address)).status, 202);
    }
    await User.create({ ...fields, email: 'pending@example.invalid', emailVerified: false });
    assert.equal((await request('pending@example.invalid')).status, 202);
    assert.equal((await post('forgot', { email }, 'https://other.invalid')).status, 403);
    for (let i = 0; i < 5; i++) assert.equal((await request('missing@example.invalid')).status, 202);
    assert.equal((await request('missing@example.invalid')).status, 429);
    assert.equal(sent.length, 0);
  });

  await t.test('failed delivery preserves the old link and late delivery cannot undo its use', async () => {
    const address = 'resend@example.invalid';
    await User.create({ ...fields, email: address });
    const normal = deliver;
    try {
      await request(address);
      const token = tokenFromMail();
      deliver = async () => { throw Error('SMTP unavailable'); };
      assert.equal((await request(address)).status, 202);
      let late;
      deliver = async message => {
        sent.push(message);
        late = tokenFromMail();
        assert.equal((await reset(token)).status, 200);
        return { accepted: [address] };
      };
      assert.equal((await request(address)).status, 202);
      assert.equal((await reset(late)).status, 400);
      assert.equal((await reset(token)).status, 400);
    } finally { deliver = normal; }
  });

  await t.test('expired and superseded links fail, strong matching passwords required', async () => {
    assert.equal((await request(email)).status, 202);
    const old = tokenFromMail();
    assert.equal((await User.findById(account._id).select('+passwordResetToken')).passwordResetToken, tokenDigest(old));
    await User.updateOne({ _id: account._id }, { passwordResetExpires: new Date(0) });
    assert.equal((await reset(old)).status, 400);
    await request(email);
    const second = tokenFromMail();
    await request(email);
    assert.equal((await reset(second)).status, 400);
    assert.equal((await reset(tokenFromMail(), { confirm: 'mismatch' })).status, 400);
    assert.equal((await reset(tokenFromMail(), { password: 'short', confirm: 'short' })).status, 400);
  });

  await t.test('one reset wins, old logins and concurrent old credentials fail, offline keys survive', async () => {
    const selections = await Promise.all([startSelection(account), startSelection(account)]);
    const before = await membershipSession(account, selections[0]);
    assert.ok(before.organizationId);
    const owner = account.id + ':' + organizationId;
    await db.collection('offlinekeys').insertOne({ _id: owner, queue: 'fixture' });
    const token = tokenFromMail();
    const results = await Promise.all([reset(token), reset(token)]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 400]);
    assert.equal((await reset(token)).status, 400);
    const updated = await fresh();
    assert.ok(await bcrypt.compare(password, updated.password));
    assert.equal(await recordLogin(User, account, true), false);
    for (const key of selections) assert.equal(await membershipSession(updated, key), null);
    assert.ok(await membershipSession(updated, await startSelection(updated)));
    assert.equal((await db.collection('offlinekeys').findOne({ _id: owner })).queue, 'fixture');
  });
});
