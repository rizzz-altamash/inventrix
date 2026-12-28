import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import Membership from '../../models/Membership.js';
import Organization from '../../models/Organization.js';
import User from '../../models/User.js';
import Product from '../../models/Product.js';
import { deliverStockAlert } from '../../lib/stockAlerter.js';

const id = () => new mongoose.Types.ObjectId();

test('failed addresses do not block the sixth eligible reader', async t => {
  const ids = Array.from({ length: 6 }, id);
  const job = { state: 'low', sent: [], deferred: [] };
  const attempted = [];
  t.mock.method(console, 'error', () => {});
  t.mock.method(Product, 'findOneAndUpdate', () => ({ select: () => ({ lean: () => ({
    _id: id(), name: 'Test', sku: 'ABC', currentStock: 1, minimumStock: 2, stockAlert: job
  }) }) }));
  t.mock.method(Product, 'updateOne', async (_, update) => {
    for (const [key, value] of Object.entries(update.$addToSet ?? {})) job[key.split('.')[1]].push(value);
  });
  t.mock.method(Product, 'exists', async () => true);
  t.mock.method(Organization, 'exists', async () => true);
  t.mock.method(Membership, 'distinct', async () => ids);
  t.mock.method(User, 'find', filter => ({ select: () => ({ limit: n => ({ lean: () =>
    ids.filter(key => !filter._id.$nin.includes(key)).slice(0, n).map(key => ({ _id: key, email: key + '@example.invalid' }))
  }) }) }));
  const scope = { match: { organizationId: id() } };
  t.mock.method(nodemailer, 'createTransport', () => ({ sendMail: async mail => {
    attempted.push(mail.to.address);
    if (attempted.length <= 5) throw new Error('fixture');
    return { accepted: [mail.to.address] };
  } }));
  await deliverStockAlert(scope);
  await deliverStockAlert(scope);
  assert.deepEqual(attempted, ids.map(key => key + '@example.invalid'));
});
