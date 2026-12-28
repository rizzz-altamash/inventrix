import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User from '../../models/User.js';
import Membership from '../../models/Membership.js';
import Organization from '../../models/Organization.js';
import { membershipSession, startSelection, switchOrganization } from '../../lib/membershipSession.js';

process.env.ORGANIZATION_ONBOARDING_ENABLED = 'true';
const id = () => new mongoose.Types.ObjectId();
const user = { _id: id(), name: 'Test', emailVerified: true, role: 'admin' };
const a = id(), b = id();
let memberships, selections, organizations;

beforeEach(t => {
  memberships = [{ _id: id(), userId: user._id, organizationId: a, role: 'staff',
    permissions: ['view_inventory'], status: 'approved' }];
  organizations = [{ _id: a, name: 'A', status: 'active' }, { _id: b, name: 'B', status: 'active' }];
  selections = new Map();
  const Selection = mongoose.models.OrganizationSelection;
  const get = query => {
    const row = selections.get(query._id);
    return row && row.userId.equals(query.userId) && row.expiresAt > query.expiresAt.$gt ? row : null;
  };
  t.mock.method(Selection.collection, 'insertOne', async row => {
    selections.set(row._id, row);
    return { insertedId: row._id };
  });
  t.mock.method(Selection.collection, 'findOne', async query => get(query));
  t.mock.method(Selection.collection, 'updateOne', async (query, update) => {
    const row = get(query);
    if (row) Object.assign(row, update.$set);
    return { matchedCount: row ? 1 : 0 };
  });
  t.mock.method(User.collection, 'findOne', async q => q._id.equals(user._id) && q.isActive && q.emailVerified ? user : null);
  const match = (row, query) => Object.entries(query).every(([key, value]) =>
    value instanceof mongoose.Types.ObjectId ? value.equals(row[key]) : row[key] === value);
  t.mock.method(Membership.collection, 'find', query => ({
    toArray: async () => memberships.filter(row => match(row, query))
  }));
  t.mock.method(Membership.collection, 'findOne', async query => memberships.find(row => match(row, query)) ?? null);
  t.mock.method(Organization.collection, 'find', query => ({
    toArray: async () => organizations.filter(org =>
      query._id.$in.some(key => key.equals(org._id)) && query.status === org.status)
  }));
  t.mock.method(Organization.collection, 'findOne', async query => organizations.find(row => match(row, query)) ?? null);
});

test('verified login uses the approved membership instead of a global admin role', async () => {
  const member = await membershipSession(user, await startSelection(user));
  assert.equal(member.organizationName, 'A');
  assert.equal(member.role, 'staff');
  assert.deepEqual(member.permissions, ['view_inventory']);
  assert.equal(member.membershipId, String(memberships[0]._id));
});

test('unverified, pending, suspended and inactive organization logins fail', async () => {
  await assert.rejects(startSelection({ ...user, emailVerified: false }), /verification/);
  for (const [status, reason] of [['pending', /approval/], ['suspended', /suspended/]]) {
    memberships[0].status = status;
    await assert.rejects(startSelection(user), reason);
  }
  memberships[0].status = 'approved';
  organizations[0].status = 'suspended';
  await assert.rejects(startSelection(user), /No active/);
  assert.equal(selections.size, 0);
});

test('verified accounts without a membership can request access only', async () => {
  memberships = [];
  const session = await membershipSession(user, await startSelection(user));
  assert.equal(session.organizationId, null);
  assert.equal(await switchOrganization(session, a), false);
});

test('declined staff can select only after approval, never as a fixed demo account', async () => {
  memberships[0].status = 'rejected';
  const selection = await startSelection(user);
  const restricted = await membershipSession(user, selection);
  assert.equal(restricted.organizationId, null);
  assert.equal(restricted.role, null);
  assert.deepEqual(restricted.permissions, []);
  assert.equal(await switchOrganization(restricted, a), false);
  await assert.rejects(startSelection({ ...user, demoOrganizationId: a }), /rejected/);
  memberships[0].status = 'approved';
  assert.equal(await switchOrganization(restricted, a), true);
  memberships[0].status = 'suspended';
  assert.equal(await membershipSession(user, selection), null);
});

test('multiple memberships require selection and switching is isolated per login', async () => {
  memberships.push({ ...memberships[0], _id: id(), organizationId: b, role: 'admin', permissions: [] });
  const first = await startSelection(user);
  const second = await startSelection(user);
  const session = await membershipSession(user, first);
  assert.equal(session.organizationId, null);
  assert.equal(session.role, null);
  assert.equal(await switchOrganization(session, id()), false);
  assert.equal(await switchOrganization(session, b), true);
  assert.equal((await membershipSession(user, first)).role, 'admin');
  assert.equal((await membershipSession(user, first)).expires, session.expires);
  assert.ok(Math.abs(Date.parse(session.expires) - Date.now() - 86400000) < 5000);
  assert.equal((await membershipSession(user, second)).role, null);
  assert.equal(await switchOrganization(session, a), true);
  assert.equal((await membershipSession(user, first)).role, 'staff');
});

test('permission changes, suspension, expiration and mismatched users invalidate access', async () => {
  const key = await startSelection(user);
  memberships[0].permissions = [];
  assert.deepEqual((await membershipSession(user, key)).permissions, []);
  assert.equal(await membershipSession({ ...user, _id: id() }, key), null);
  memberships[0].status = 'suspended';
  assert.equal(await membershipSession(user, key), null);
  memberships[0].status = 'approved';
  selections.get(key).expiresAt = new Date(0);
  assert.equal(await membershipSession(user, key), null);
});
