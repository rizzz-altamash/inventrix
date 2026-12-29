import mongoose from 'mongoose';
import { demoOrganizations } from '../lib/demoAccounts.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Movement from '../models/InventoryMovement.js';
import { DemoError, runCLI } from './demo-db.mjs';
import { demoTeam } from './02-create-demo-accounts.mjs';
import { buildRows } from './03-seed-demo-inventory.mjs';

// Operators use the same run ID for preview, apply and any retries of one restoration.
export async function restoreDemo(db, apply, slug, runId) {
  const index = demoOrganizations.findIndex(def => def.slug === slug);
  if (db !== mongoose.connection.db || index < 0 || typeof runId !== 'string' ||
      !/^[a-z0-9][a-z0-9_-]{5,63}$/.test(runId)) {
    throw new DemoError('Specify a demo slug and a unique 6–64 character lowercase restore ID.');
  }
  const def = demoOrganizations[index];
  const restore = async session => {
    const data = await demoTeam(def, session);
    if (!data || data.org.currency !== 'INR' || data.org.$isDefault('currency'))
      throw new DemoError('Verified seeded demo with stored INR currency required.');
    const { org, team } = data;
    const orgs = db.collection('organizations');
    const target = { _id: org._id, slug, publicDemo: true, status: 'active', demoInventoryVersion: 1 };
    const seed = await orgs.findOne(target, { session });
    if (!seed || await db.collection('memberships').countDocuments({ organizationId: org._id }, { session }) !== 3)
      throw new DemoError('Unexpected demo organization or team.');
    if (seed.demoRestoreRuns?.includes(runId)) return { slug, runId, status: 'already restored' };

    const owned = { organizationId: org._id, $expr: { $eq: ['$organizationId', org._id] } };
    const counts = {};
    const collections = ['inventorymovements', 'products', 'categories'];
    for (const name of collections) counts[name] = await db.collection(name).countDocuments(owned, { session });
    const sessions = await db.collection('organizationselections').countDocuments({
      userId: { $in: team }, expiresAt: { $gt: new Date() }
    }, { session });
    const report = { slug, runId, ...counts, sessions, replacement: '6 categories, 24 products, 264 movements' };
    if (!apply) return { ...report, status: sessions ? 'blocked by active sessions' : 'preview' };
    if (sessions) throw new DemoError('Unexpired demo sessions. Wait for expiry before restoring.');

    // Never reuse product IDs. Old queued movements hit the ordinary unavailable-product
    // review path. Retain movement receipts so acknowledged writes cannot execute twice.
    const { categories, products, movements } = buildRows(index, org, team);
    const change = { $addToSet: { demoRestoreRuns: runId } };
    if (index === 0) change.$set = { demoAgreementIds: products.slice(0, 8).map(row => row._id) };
    const mark = await orgs.updateOne({ ...target, demoRestoreRuns: { $ne: runId } }, change, { session });
    if (!mark.modifiedCount) throw new DemoError('Demo inventory changed. Preview again.');
    for (const name of collections) await db.collection(name).deleteMany(owned, { session });
    await Category.insertMany(categories, { session });
    await Product.insertMany(products, { session });
    await Movement.insertMany(movements, { session });
    return { ...report, status: 'restored' };
  };
  return apply ? mongoose.connection.transaction(restore) : restore(null);
}

runCLI(import.meta.url, async (db, apply) => {
  console.table([await restoreDemo(db, apply, process.env.INVENTRIX_DEMO_SLUG, process.env.INVENTRIX_RESTORE_ID)]);
});
