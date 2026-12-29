import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import Membership from '../../models/Membership.js';
import Organization from '../../models/Organization.js';
import User from '../../models/User.js';
import { deriveJoinCode, hashJoinCode } from '../../lib/organizationCode.js';
import { notifyReviewers } from '../../lib/team.js';

process.env.NEXTAUTH_URL = 'https://example.invalid';
process.env.NEXTAUTH_SECRET = 'fixture-only';
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.endsWith('/lib/organizationApi.js')) {
      if (name === './auth.js') return { shortCircuit: true, url: 'data:text/javascript,export const authOptions={}' };
      if (name === 'next-auth/next') return { shortCircuit: true,
        url: 'data:text/javascript,export const getServerSession=async()=>globalThis.teamFixture' };
    }
    return next(name, context);
  }
});
const { handleOrganization } = await import('../../lib/organizationApi.js');
hooks.deregister();

const id = () => new mongoose.Types.ObjectId();
const org = id(), admin = id(), staff = id(), membership = id();
const actor = { id: String(admin), organizationId: String(org), role: 'admin', organizationAccount: true,
  membershipId: String(id()), selectionId: 'fixture', organizationName: 'Shop <A>' };
const target = { membershipId: String(membership), version: 0 };
const approve = { ...target, action: 'approve', permissions: ['view_inventory'] };
const post = (body, action = 'review') => handleOrganization(action, new Request('https://example.invalid/api', {
  method: 'POST', headers: { origin: process.env.NEXTAUTH_URL, 'content-type': 'application/json' },
  body: JSON.stringify(body)
}));
const list = (query = '') => handleOrganization('team', new Request('https://example.invalid/api' + query));
let row, deliveries, failMail;

beforeEach(t => {
  globalThis.teamFixture = { user: { ...actor } };
  row = { _id: membership, userId: staff, role: 'staff', organizationId: org, status: 'pending',
    permissions: ['view_inventory', 'manage_inventory'], __v: 0 };
  deliveries = [];
  failMail = false;
  t.mock.method(nodemailer, 'createTransport', () => ({
    async sendMail(message) {
      if (failMail) throw new Error('private diagnostic');
      deliveries.push(message);
    }
  }));
  t.mock.method(Membership.collection, 'findOneAndUpdate', async (filter, update) => {
    if (!filter._id.equals(row._id) || !filter.organizationId.equals(row.organizationId) ||
        filter.role !== row.role || filter.status !== row.status || row.__v !== filter.__v ||
        filter.userId.$ne.equals(row.userId)) return null;
    row = { ...row, ...update.$set, __v: row.__v + update.$inc.__v };
    return { userId: row.userId };
  });
  t.mock.method(User.collection, 'findOne', async filter => {
    assert.ok(filter._id.equals(staff));
    assert.equal(filter.isActive && filter.emailVerified && filter.organizationAccount, true);
    return { email: 'staff@example.invalid' };
  });
});

test('only selected organization administrators may list, update or rotate', async () => {
  for (const change of [{ role: 'staff' }, { organizationId: null }, { membershipId: null }]) {
    globalThis.teamFixture.user = { ...actor, ...change };
    assert.equal((await list()).status, 403);
    assert.equal((await post(approve)).status, 403);
    assert.equal((await post({ confirm: true }, 'rotate')).status, 403);
  }
  assert.equal(row.__v, 0);
});

test('team list scopes counts and profiles and returns only display fields', async t => {
  const check = filter => {
    assert.ok(filter.organizationId.equals(org));
    assert.equal(filter.role, 'staff');
    assert.equal(filter.status, 'pending');
  };
  t.mock.method(Membership.collection, 'countDocuments', async filter => { check(filter); return 1; });
  t.mock.method(Membership.collection, 'find', (filter, options) => {
    check(filter);
    assert.equal(options.limit, 20);
    return { toArray: async () => [{ ...row }] };
  });
  t.mock.method(User.collection, 'find', filter => {
    assert.deepEqual(filter._id.$in, [staff]);
    assert.equal(filter.isActive && filter.emailVerified && filter.organizationAccount, true);
    return { toArray: async () => [{ _id: staff, name: 'A', password: 'secret', email: 'a@example.invalid' }] };
  });
  assert.deepEqual(await (await list('?summary=count')).json(), { total: 1 });
  const response = await list();
  assert.match(response.headers.get('cache-control'), /no-store/);
  const data = await response.json();
  assert.equal(data.members[0].name, 'A');
  assert.doesNotMatch(JSON.stringify(data), /secret|userId|organizationId/);
  assert.equal((await list('?organizationId=other')).status, 400);
});

test('invalid grants, client authority, foreign targets, admins and self changes are rejected', async () => {
  for (const permissions of [[], ['view_inventory', 'admin'], ['view_inventory', 'view_reports'],
    ['view_inventory', 'view_inventory']]) {
    assert.equal((await post({ ...approve, permissions })).status, 400);
  }
  assert.equal((await post({ ...approve, role: 'admin' })).status, 400);
  const original = row;
  for (const change of [{ organizationId: id() }, { role: 'admin' }, { userId: admin }]) {
    row = { ...original, ...change };
    assert.equal((await post(approve)).status, 409);
  }
  assert.equal(deliveries.length, 0);
});

test('only one competing decision commits and sends a staff notification', async () => {
  const responses = await Promise.all([post(approve), post(approve)]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
  assert.equal(row.status, 'approved');
  assert.ok(row.reviewedBy.equals(admin));
  assert.ok(row.reviewedAt instanceof Date);
  assert.equal(deliveries.length, 1);
  assert.equal(deliveries[0].to.address, 'staff@example.invalid');
  assert.match(deliveries[0].html, /Shop &lt;A&gt;/);
  assert.match(deliveries[0].html, /auth\/signin/);
  assert.equal((await post({ ...target, action: 'reject' })).status, 409);
});

test('staff grants, suspension and reactivation enforce state and version', async () => {
  assert.equal((await post({ ...target, action: 'suspend' })).status, 409);
  await post(approve);
  const permissions = ['view_inventory', 'export_data'];
  assert.equal((await post({ ...target, version: 1, action: 'permissions', permissions })).status, 200);
  assert.deepEqual(row.permissions, permissions);
  assert.equal((await post({ ...target, version: 2, action: 'suspend' })).status, 200);
  assert.equal(row.status, 'suspended');
  assert.equal((await post({ ...target, version: 3, action: 'reactivate' })).status, 200);
  assert.equal(row.status, 'approved');
  assert.equal((await post({ ...target, version: 2, action: 'suspend' })).status, 409);
  assert.equal(deliveries.length, 1);
});

test('rejection reason is escaped and SMTP errors do not undo the decision', async t => {
  await post({ ...target, action: 'reject', reason: '<b>note</b>' });
  assert.equal(row.status, 'rejected');
  assert.match(deliveries[0].html, /&lt;b&gt;note/);
  row.status = 'pending';
  failMail = true;
  const log = t.mock.method(console, 'error', () => {});
  const result = await post({ ...approve, version: 1 });
  assert.deepEqual(await result.json(), { status: 'approved', notified: false });
  assert.equal(row.status, 'approved');
  assert.doesNotMatch(JSON.stringify(log.mock.calls[0].arguments), /private diagnostic/);
});

test('new requests use the target organization and opted-in verified administrators', async t => {
  const distinct = t.mock.method(Membership.collection, 'distinct', async (key, filter) => {
    assert.equal(key, 'userId');
    assert.ok(filter.organizationId.equals(org));
    assert.equal(filter.role, 'admin');
    assert.equal(filter.status, 'approved');
    assert.equal(filter['notificationPreferences.receiveJoinRequests'].$ne, false);
    return [admin];
  });
  t.mock.method(User.collection, 'find', filter => {
    assert.deepEqual(filter._id.$in, [admin]);
    assert.equal(filter.isActive && filter.emailVerified && filter.organizationAccount, true);
    return { toArray: async () => [{ email: 'admin@example.invalid' }] };
  });
  await notifyReviewers({ _id: org, settings: { notifyAdminOnJoinRequest: false } });
  assert.equal(distinct.mock.callCount(), 0);
  await notifyReviewers({ _id: org, name: 'A' });
  assert.equal(deliveries.length, 1);
  assert.equal(deliveries[0].to.address, 'admin@example.invalid');
  assert.match(deliveries[0].html, /example.invalid\/team/);
});

test('rotation needs confirmation and updates the selected organization hash and seed together', async t => {
  t.mock.method(mongoose.models.AuthBucket.collection, 'findOneAndUpdate', async () => null);
  let fields;
  t.mock.method(Organization.collection, 'updateOne', async (filter, update) => {
    assert.ok(filter._id.equals(org));
    assert.equal(filter.status, 'active');
    assert.equal(filter['settings.allowJoinRequests'], true);
    fields = update.$set;
    return { matchedCount: 1 };
  });
  assert.equal((await post({ confirm: false }, 'rotate')).status, 400);
  assert.equal(fields, undefined);
  const response = await post({ confirm: true }, 'rotate');
  assert.match(response.headers.get('cache-control'), /no-store/);
  const data = await response.json();
  assert.equal(deriveJoinCode(org, fields.joinCodeSeed), data.joinCode);
  assert.equal(hashJoinCode(data.joinCode), fields.joinCodeHash);
  assert.deepEqual(Object.keys(data).sort(), ['joinCode', 'organizationId']);
});

test('signed-in staff requesting another business notify only that business after insertion', async t => {
  const other = id(), reviewer = id();
  const joinCode = '01234567-01234567-01234567-01234567';
  globalThis.teamFixture.user = { ...actor, role: 'staff', id: String(staff) };
  t.mock.method(mongoose.models.AuthBucket.collection, 'findOneAndUpdate', async () => null);
  t.mock.method(Organization.collection, 'findOne', async filter => {
    assert.deepEqual(filter.publicDemo, { $ne: true });
    assert.equal(filter.joinCodeHash, hashJoinCode(joinCode));
    return { _id: other, name: 'Other Store', settings: { notifyAdminOnJoinRequest: true } };
  });
  t.mock.method(Membership.collection, 'findOne', async () => null);
  let inserted = false;
  t.mock.method(Membership.collection, 'insertOne', async doc => {
    assert.ok(doc.organizationId.equals(other));
    assert.ok(doc.userId.equals(staff));
    assert.equal(doc.status, 'pending');
    if (inserted) throw Object.assign(new Error(), { code: 11000 });
    inserted = true;
    return { insertedId: doc._id };
  });
  t.mock.method(Membership.collection, 'distinct', async (key, filter) => {
    assert.ok(inserted);
    assert.ok(filter.organizationId.equals(other));
    return [reviewer];
  });
  t.mock.method(User.collection, 'find', filter => {
    assert.deepEqual(filter._id.$in, [reviewer]);
    return { toArray: async () => [{ email: 'reviewer@example.invalid' }] };
  });
  const result = await post({ joinCode }, 'join');
  assert.equal(result.status, 201);
  assert.deepEqual(await result.json(), { status: 'pending' });
  assert.equal((await post({ joinCode }, 'join')).status, 409);
  assert.equal(deliveries.length, 1);
  assert.equal(deliveries[0].to.address, 'reviewer@example.invalid');
  assert.match(deliveries[0].html, /Other Store/);
  assert.ok(!deliveries[0].html.includes(joinCode));
});
