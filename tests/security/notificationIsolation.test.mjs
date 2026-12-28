import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import Membership from '../../models/Membership.js';
import Organization from '../../models/Organization.js';
import User from '../../models/User.js';
import Product from '../../models/Product.js';
import { inventoryScope } from '../../lib/inventoryScope.js';
import { resolveOrganizationAccess } from '../../lib/organizationAccess.js';
import { deliverStockAlert } from '../../lib/stockAlerter.js';

const id = () => new mongoose.Types.ObjectId();

test('alerts use the same organization for products, membership permissions and opt-in', async t => {
  const a = id(), b = id(), reader = id(), owner = id(), foreign = id();
  const members = [
    { userId: owner, organizationId: a, role: 'admin', permissions: [] },
    { userId: reader, organizationId: a },
    { userId: foreign, organizationId: b },
    { userId: id(), organizationId: a, status: 'suspended' },
    { userId: id(), organizationId: a, optedIn: false },
    { userId: id(), organizationId: a, permissions: [] },
    { userId: id(), organizationId: a, isActive: false }
  ].map(m => ({ status: 'approved', permissions: ['view_inventory'], role: 'staff',
    optedIn: true, isActive: true, ...m }));
  const items = [{ organizationId: a, name: 'Local' }, { organizationId: b, name: 'Foreign' },
    { name: 'Legacy' }];
  const sent = [];
  t.mock.method(nodemailer, 'createTransport', () => ({ sendMail: async message => { sent.push(message); return { accepted: [message.to.address] }; } }));
  t.mock.method(User, 'exists', async () => ({ _id: owner }));
  t.mock.method(Membership.collection, 'findOne', async () => members[0]);
  t.mock.method(Organization.collection, 'findOne', async () => ({ _id: a }));
  const scope = inventoryScope(await resolveOrganizationAccess(owner, a));
  t.mock.method(Product.collection, 'findOneAndUpdate', async query => {
    assert.equal(query.status, 'active');
    const item = items.find(item => query.organizationId.equals(item.organizationId));
    return { ...item, _id: id(), sku: 'A', currentStock: 2, minimumStock: 3, stockAlert: { state: 'low' } };
  });
  t.mock.method(Product.collection, 'findOne', async () => ({ _id: id() }));
  t.mock.method(Product.collection, 'updateOne', async () => ({ matchedCount: 1 }));
  t.mock.method(Membership.collection, 'distinct', async (field, query) => {
    assert.equal(field, 'userId');
    assert.equal(query.status, 'approved');
    assert.equal(query['notificationPreferences.receiveLowStockAlerts'], true);
    assert.deepEqual(query.$or, [{ role: 'admin' }, { role: 'staff', permissions: 'view_inventory' }]);
    return members.filter(m => query.organizationId.equals(m.organizationId) && m.status === query.status &&
      m.optedIn && (m.role === 'admin' || m.permissions.includes('view_inventory'))).map(m => m.userId);
  });
  t.mock.method(User.collection, 'find', query => ({
    toArray: async () => {
      assert.equal(query.organizationAccount, true);
      assert.equal(query.emailVerified, true);
      assert.equal(query.isActive, true);
      return members.filter(m => m.isActive === query.isActive &&
        query._id.$in.some(key => key.equals(m.userId))).map(m => ({ _id: m.userId, email: m.userId + '@example.invalid' }));
    }
  }));
  await deliverStockAlert(scope);
  assert.deepEqual(sent.map(message => message.to.address), [owner, reader].map(key => key + '@example.invalid'));
  for (const message of sent) {
    assert.match(message.subject, /Local/);
    assert.doesNotMatch(message.html, /Foreign|Legacy/);
  }
});
