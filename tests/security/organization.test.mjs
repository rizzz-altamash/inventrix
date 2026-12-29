import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import Organization from '../../models/Organization.js';
import Membership from '../../models/Membership.js';
import User from '../../models/User.js';
import { generateJoinCode, hashJoinCode } from '../../lib/organizationCode.js';
import {
  resolveOrganizationAccess, organizationFilter, canAccess, findJoinableOrganization
} from '../../lib/organizationAccess.js';

const id = () => new mongoose.Types.ObjectId();
const user = id(), other = id(), a = id(), b = id();
const organization = () => ({
  name: 'Sample Shop', slug: 'sample-shop', ownerId: user,
  businessEmail: 'owner@example.invalid', joinCodeHash: hashJoinCode(generateJoinCode())
});

test('organization validates defaults and hides the join hash', async () => {
  const org = new Organization(organization());
  await org.validate();
  assert.equal(org.currency, 'INR');
  assert.equal(org.timezone, 'Asia/Kolkata');
  assert.equal(org.status, 'active');
  org.joinCodeSeed = generateJoinCode();
  assert.equal(org.toJSON().joinCodeSeed, undefined);
  assert.equal(Organization.schema.path('joinCodeSeed').options.select, false);
  assert.equal(org.toJSON().joinCodeHash, undefined);
  assert.equal(Organization.schema.path('joinCodeHash').options.select, false);
});

test('invalid organization details fail validation', async () => {
  for (const fields of [{ name: ' ' }, { ownerId: null }, { slug: 'a/b' }, { businessEmail: 'bad' },
    { joinCodeHash: 'raw' }, { currency: '???' }, { timezone: 'Mars/Base' }, { status: 'unknown' }]) {
    await assert.rejects(new Organization({ ...organization(), ...fields }).validate(),
      error => error instanceof mongoose.Error.ValidationError && !!error.errors[Object.keys(fields)[0]]);
  }
});

test('membership defaults to pending staff and declares per-organization uniqueness', async () => {
  const member = new Membership({ userId: user, organizationId: a });
  await member.validate();
  assert.equal(member.status, 'pending');
  assert.equal(member.role, 'staff');
  assert.deepEqual([...member.permissions], ['view_inventory', 'manage_inventory']);
  assert.ok(Membership.schema.indexes().some(([keys, options]) =>
    keys.organizationId === 1 && keys.userId === 1 && options.unique));
});

test('membership rejects missing IDs, unknown roles and forbidden or duplicate grants', async () => {
  for (const fields of [{ userId: null }, { organizationId: null }, { role: 'owner' },
    { status: 'active' }, { permissions: ['view_reports'] }, { permissions: ['manage_users'] },
    { permissions: ['export_data', 'export_data'] }]) {
    await assert.rejects(new Membership({ userId: user, organizationId: a, ...fields }).validate(),
      error => error instanceof mongoose.Error.ValidationError && !!error.errors[Object.keys(fields)[0]]);
  }
});

// Match the actual query predicates against isolated records without opening a database.
function fixtures(t) {
  const account = { _id: user, organizationAccount: true, isActive: true, emailVerified: true };
  const organizations = [{ _id: a, status: 'active' }, { _id: b, status: 'active' }];
  const members = [
    { organizationId: a, userId: user, status: 'approved', role: 'admin', permissions: [] },
    { organizationId: b, userId: other, status: 'approved', role: 'admin', permissions: [] }
  ];
  const match = (rows, query) => rows.find(row => Object.entries(query).every(([key, value]) =>
    value?.$ne !== undefined ? row[key] !== value.$ne :
      value instanceof mongoose.Types.ObjectId ? value.equals(row[key]) : row[key] === value)) ?? null;
  t.mock.method(User, 'exists', async query => match([account], query));
  t.mock.method(Organization, 'exists', async query => match(organizations, query));
  t.mock.method(Organization, 'findOne', query => ({
    select: () => ({ lean: async () => match(organizations, query) })
  }));
  t.mock.method(Membership, 'findOne', query => ({
    select: () => ({ lean: async () => match(members, query) })
  }));
  return { account, organizations, members };
}

test('tenant switch requires a matching membership and uses the destination role', async t => {
  const { members } = fixtures(t);
  const admin = await resolveOrganizationAccess(user, a);
  assert.ok(canAccess(admin, 'admin'));
  assert.equal(await resolveOrganizationAccess(user, b), null);
  members.push({ organizationId: b, userId: user, status: 'approved', role: 'staff', permissions: ['view_inventory'] });
  const staff = await resolveOrganizationAccess(String(user), String(b));
  assert.ok(canAccess(staff, 'view_inventory'));
  for (const action of ['admin', 'manage_inventory', 'export_data', 'unknown']) {
    assert.equal(canAccess(staff, action), false);
  }
  assert.equal(canAccess(admin, 'unknown'), false);
  assert.equal(canAccess({ ...staff, role: 'admin' }, 'admin'), false);
  members[2].permissions = ['manage_users'];
  assert.equal(await resolveOrganizationAccess(user, b), null);
});

test('resource filters bind the verified organization and reject forged or missing IDs', async t => {
  fixtures(t);
  const scope = await resolveOrganizationAccess(user, a);
  const product = id();
  assert.deepEqual(organizationFilter(scope), { organizationId: a });
  assert.deepEqual(organizationFilter(scope, String(product)), { organizationId: a, _id: product });
  assert.throws(() => organizationFilter({ ...scope, organizationId: b }));
  assert.throws(() => organizationFilter(scope, undefined));
  assert.throws(() => organizationFilter(scope, { $ne: null }));
  assert.equal(await resolveOrganizationAccess(user, { $ne: null }), null);
  assert.equal(await resolveOrganizationAccess('', a), null);
});

test('pending, suspended and rejected members have no access', async t => {
  const { members } = fixtures(t);
  for (const status of ['pending', 'suspended', 'rejected']) {
    members[0].status = status;
    assert.equal(await resolveOrganizationAccess(user, a), null);
  }
});

test('inactive or unverified users and unavailable organizations are denied', async t => {
  const { account, organizations } = fixtures(t);
  for (const field of ['organizationAccount', 'isActive', 'emailVerified']) {
    account[field] = false;
    assert.equal(await resolveOrganizationAccess(user, a), null);
    account[field] = true;
  }
  for (const status of ['suspended', 'archived']) {
    organizations[0].status = status;
    assert.equal(await resolveOrganizationAccess(user, a), null);
  }
});

test('join codes only identify open, active organizations and cannot grant access', async t => {
  const { organizations } = fixtures(t);
  const code = generateJoinCode();
  const hash = hashJoinCode(code);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(hashJoinCode(' ' + code.toUpperCase()), hash);
  const org = organizations[1];
  org.joinCodeHash = hash;
  org['settings.allowJoinRequests'] = true;
  assert.equal((await findJoinableOrganization(code))._id, b);
  assert.equal(await resolveOrganizationAccess(user, b), null);
  for (const invalid of [null, {}, 'short', generateJoinCode()]) {
    assert.equal(await findJoinableOrganization(invalid), null);
  }
  org['settings.allowJoinRequests'] = false;
  assert.equal(await findJoinableOrganization(code), null);
  org['settings.allowJoinRequests'] = true;
  org.publicDemo = true;
  assert.equal(await findJoinableOrganization(code), null);
  org.publicDemo = false;
  org.status = 'archived';
  assert.equal(await findJoinableOrganization(code), null);
});
