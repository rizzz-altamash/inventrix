import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { startReplica } from './replica.mjs';
import { resetInventory } from '../../scripts/01-reset-inventrix.mjs';
import { createAccounts } from '../../scripts/02-create-demo-accounts.mjs';
import { seedInventory } from '../../scripts/03-seed-demo-inventory.mjs';
import { demoOrganizations } from '../../lib/demoAccounts.js';
import { startSelection, membershipSession } from '../../lib/membershipSession.js';
import { demoProductIds, resolveOrganizationAccess } from '../../lib/organizationAccess.js';

test('preview, cancellation, scoped reset and repeatable public demo accounts', { timeout: 120000 }, async t => {
  const stop = await startReplica();
  t.after(stop);
  process.env.ORGANIZATION_ONBOARDING_ENABLED = 'true';
  const { db } = mongoose.connection;
  assert.equal(db.databaseName, 'inventrix_fixture');
  await db.collection('users').insertOne({ email: 'legacy@fixture.invalid' });
  await db.collection('products').insertOne({ sku: 'OLD' });
  await resetInventory(db, false);
  await assert.rejects(resetInventory(db, true, async () => false), /Cancelled/);
  assert.equal(await db.collection('users').countDocuments(), 1);
  await resetInventory(db, true, async phrase => phrase === 'DELETE inventrix_fixture 2');
  assert.equal(await db.collection('products').countDocuments(), 0);
  await createAccounts(db, false);
  assert.equal(await db.collection('users').countDocuments(), 0);
  await createAccounts(db, true);
  await createAccounts(db, true);
  await seedInventory(db, false);
  assert.equal(await db.collection('products').countDocuments(), 0);
  await seedInventory(db, true);
  await seedInventory(db, true);
  assert.equal(await db.collection('users').countDocuments(), 6);
  assert.equal(await db.collection('memberships').countDocuments(), 6);
  const organizations = await db.collection('organizations').find().toArray();
  assert.equal(organizations.length, 2);
  for (const demo of demoOrganizations) {
    const org = organizations.find(org => org.slug === demo.slug);
    const filter = { organizationId: org._id };
    assert.equal(await db.collection('categories').countDocuments(filter), 6);
    const products = await db.collection('products').find(filter).toArray();
    assert.equal(products.length, 24);
    for (const product of products) {
      const history = await db.collection('inventorymovements').find({ ...filter, productId: product._id })
        .sort({ timestamp: 1 }).toArray();
      assert.equal(history.length, 11);
      let balance = 0;
      for (const movement of history) {
        assert.equal(movement.previousStock, balance);
        balance += movement.quantity * (movement.type === 'in' ? 1 : -1);
        assert.equal(movement.newStock, balance);
      }
      assert.equal(balance, product.currentStock);
    }
    for (const account of demo.accounts) {
      const user = await db.collection('users').findOne({ email: account.email });
      assert.notEqual(user.password, account.password);
      const session = await membershipSession(user, await startSelection(user));
      assert.equal(session.organizationName, demo.name);
      assert.equal(session.role, account.role);
      assert.equal(session.publicDemo, true);
      const scope = await resolveOrganizationAccess(user._id, org._id);
      const ids = demoProductIds(scope);
      if (demo.slug === 'demo-juniper-retail') {
        assert.equal(ids.length, 8);
        assert.equal(products.find(p => String(p._id) === ids[0]).sku, 'SCN-10');
        assert.ok(ids.every(id => products.some(p => String(p._id) === id)));
      } else assert.equal(ids, undefined);
      const other = organizations.find(other => other.slug !== demo.slug);
      assert.equal(await resolveOrganizationAccess(user._id, other._id), null);
    }
  }
  const juniper = organizations.find(org => org.slug === 'demo-juniper-retail');
  const collection = db.collection('organizations');
  await collection.updateOne({ _id: juniper._id }, { $unset: { demoAgreementIds: 1 } });
  await seedInventory(db, false);
  assert.equal((await collection.findOne({ _id: juniper._id })).demoAgreementIds, undefined);
  await seedInventory(db, true);
  await seedInventory(db, true);
  assert.deepEqual((await collection.findOne({ _id: juniper._id })).demoAgreementIds, juniper.demoAgreementIds);
  await db.collection('organizations').updateOne({}, { $set: { publicDemo: false } });
  await assert.rejects(createAccounts(db, true), /Conflicting/);
});
