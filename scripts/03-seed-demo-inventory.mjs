import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Movement from '../models/InventoryMovement.js';
import { demoOrganizations } from '../lib/demoAccounts.js';
import { DemoError, runCLI } from './demo-db.mjs';
import { demoTeam } from './02-create-demo-accounts.mjs';

const agreements = JSON.parse(readFileSync(new URL('../ai-backend/app/recruiter_assets/catalog.json', import.meta.url), 'utf8'));
const prices = { 'SCN-10': 3499, 'ROL-80': 95, 'PRT-42': 11990, 'BIN-24': 380,
  'SCL-30': 3290, 'CBL-20': 499, 'BOX-60': 55, 'TRY-90': 5490 };
const samples = agreements.map(row => [row.sku, row.name, prices[row.sku], row.currentStock, row.minimumStock, row.supplier]);
const catalogs = [
  [
    ['Store equipment', 'Juniper Fixtures', ...samples.slice(0, 4)],
    ['Dispatch supplies', 'SwiftPack', ...samples.slice(4)],
    ['Audio', 'Aurora Audio', ['AUD-100', 'Wireless earbuds', 1890], ['MIC-204', 'Lapel microphone', 950], ['SPK-20', 'Pocket speaker', 1299], ['HD-41', 'Studio headphones', 2590]],
    ['Mobile accessories', 'Citrine Digital', ['PWR-12', 'Power bank 10000 mAh', 1599], ['PAD-18', 'Wireless charging pad', 999], ['STN-55', 'Phone stand', 350], ['TRV-67', 'Travel adapter', 890]],
    ['Home office', 'Vista Office', ['KEY-88', 'Compact keyboard', 1590], ['MSE-02', 'Bluetooth mouse', 799], ['CAM-72', 'HD webcam', 2250], ['MAT-04', 'Desk mat', 450]],
    ['Lighting', 'Luma Works', ['LMP-50', 'Reading lamp', 1250], ['LED-20', 'USB light strip', 590], ['BUL-09', 'Smart bulb 9W', 499], ['NIT-11', 'Motion night light', 675]]
  ],
  [
    ['Hand tools', 'Anchor Forge', ['HAM-16', 'Claw hammer', 550, 14, 6], ['PLR-07', 'Combination pliers', 320], ['DRV-12', 'Screwdriver set', 890], ['SPN-08', 'Spanner set', 1450]],
    ['Fasteners', 'Crest Hardware', ['BLT-10', 'M10 bolt box', 260], ['SCR-04', 'Wood screw pack', 190], ['WSH-12', 'Steel washers', 110], ['NUT-08', 'Hex nuts pack', 155]],
    ['Protective gear', 'Summit Gear', ['GLV-25', 'Grip gloves', 180], ['VST-28', 'Reflective vest', 350], ['GOG-20', 'Safety goggles', 230], ['HLM-60', 'Site helmet', 590]],
    ['Workshop storage', 'Bayview Systems', ['RCK-04', 'Steel rack', 4900], ['TOL-16', 'Tool case', 1100], ['DRW-06', 'Drawer organizer', 680], ['HOK-10', 'Pegboard hooks', 220]],
    ['Measuring tools', 'Arc Instruments', ['TAP-05', 'Measuring tape 5 m', 250], ['CAL-15', 'Digital caliper', 1890], ['LVL-40', 'Spirit level', 650], ['SQR-30', 'Carpenter square', 380]],
    ['Packing materials', 'Dockside Packaging', ['WRP-50', 'Stretch wrap', 460], ['TPE-48', 'Carton tape', 75], ['ENV-22', 'Padded envelopes', 290], ['TAG-10', 'Shipping tags', 140]]
  ]
];

const colors = ['#4F46E5', '#0D9488', '#D97706', '#9333EA', '#0284C7', '#E11D48'];
const day = 86400000;

export function buildRows(index, org, team) {
  const categories = [], products = [], movements = [];
  const organizationId = org._id;
  const now = Date.now();
  const warehouse = index ? 'Chennai Port' : 'Pune Central';
  for (const [group, [name, supplier, ...items]] of catalogs[index].entries()) {
    const category = new Category({ organizationId, name, color: colors[group], sortOrder: group,
      description: name + ' at ' + warehouse });
    categories.push(category);
    for (const [sku, title, price, quantity, threshold, vendor] of items) {
      const n = products.length;
      const minimumStock = threshold ?? (price < 500 ? 20 : 8);
      const currentStock = quantity ?? (n % 11 === 0 ? 0 : n % 5 === 0 ? minimumStock - 2 : minimumStock + 5 + (n * 13) % 53);
      const costPrice = Math.round(price * (0.57 + n % 6 * 0.04));
      const location = { warehouse, zone: String.fromCharCode(65 + group), shelf: String(n % 4 + 1) };
      const product = new Product({ organizationId, name: title, sku, category: category._id,
        price, costPrice, currentStock, minimumStock, maximumStock: Math.max(100, currentStock * 3),
        reorderPoint: minimumStock, reorderQuantity: minimumStock * 2, supplier: { name: vendor ?? supplier },
        brand: vendor ?? supplier, location, createdBy: team[0], updatedBy: team[2],
        createdAt: new Date(now - 60 * day), valuationSince: new Date(now - 60 * day), tags: [name.toLowerCase(), 'demo'] });
      // A purchase, nine sales and one replenishment reconcile to the displayed balance.
      const sales = Array.from({ length: 9 }, (_, i) => 1 + (i * 3 + n) % (price > 1500 ? 3 : 8));
      const sold = sales.reduce((a, b) => a + b, 0);
      const restock = sales.slice(6).reduce((a, b) => a + b, 0);
      const events = [currentStock + sold - restock, ...sales.slice(0, 6).map(q => -q),
        restock, ...sales.slice(6).map(q => -q)];
      let stock = 0;
      for (const [i, delta] of events.entries()) {
        const incoming = delta > 0;
        const timestamp = new Date(now - [59, 48, 39, 31, 24, 17, 12, 9, 6, 2, 0][i] * day - (n + 1) * 900000);
        movements.push({ organizationId, productId: product._id, userId: team[incoming ? 1 : 2],
          type: incoming ? 'in' : 'out', reason: incoming ? 'purchase' : 'sale', quantity: Math.abs(delta),
          previousStock: stock, newStock: stock + delta, timestamp, location,
          reference: (incoming ? 'PO-' : 'SO-') + sku + '-' + (i + 1),
          cost: { currency: 'INR', ...(!incoming && { unitPrice: price }), unitCost: costPrice, totalCost: costPrice * Math.abs(delta) } });
        stock += delta;
        product[incoming ? 'lastRestocked' : 'lastSold'] = timestamp;
      }
      if (stock !== currentStock) throw new DemoError('Inventory reconciliation failed.');
      product.totalSold = sold;
      product.averageMonthlySales = Math.round(sold / 2);
      products.push(product);
    }
  }
  return { categories, products, movements };
}

export async function seedInventory(db, apply) {
  async function seed(session) {
    const results = [];
    for (const [index, def] of demoOrganizations.entries()) {
      const workspace = await demoTeam(def, session);
      if (!workspace) throw new DemoError('Run the account script first.');
      const { org, team } = workspace;
      if (org.currency !== 'INR' || org.$isDefault('currency')) throw new DemoError('Confirm the stored demo currency is INR.');
      const target = { _id: org._id, publicDemo: true };
      const collection = db.collection('organizations');
      const seeded = await collection.findOne({ ...target, demoInventoryVersion: 1 }, { session });
      if (seeded && index === 0 && !Object.hasOwn(seeded, 'demoAgreementIds')) {
        // Backfill only the original Juniper seed, using its recorded purchase history.
        const ids = [];
        for (const row of agreements) {
          const product = await db.collection('products').findOne({
            organizationId: org._id, sku: row.sku, name: row.name, status: 'active',
            'supplier.name': row.supplier, createdBy: team[0], tags: 'demo'
          }, { session });
          const moves = product && await db.collection('inventorymovements').find({
            organizationId: org._id, productId: product._id, reference: 'PO-' + row.sku + '-1',
            type: 'in', reason: 'purchase', previousStock: 0, userId: team[1]
          }, { session }).limit(2).toArray();
          if (moves?.length !== 1) throw new DemoError('Cannot verify original Juniper seed. No relinking.');
          ids.push(product._id);
        }
        if (apply) {
          const saved = await collection.updateOne({ ...target, demoAgreementIds: { $exists: false } },
            { $set: { demoAgreementIds: ids } }, { session });
          if (!saved.modifiedCount) throw new DemoError('Demo links changed.');
        }
        results.push({ name: def.name, status: apply ? 'linked 8 agreements' : 'would link 8 agreements' });
        continue;
      }
      if (seeded) {
        results.push({ name: def.name, status: 'already seeded' });
        continue;
      }
      for (const model of [Product, Category, Movement]) {
        if (await model.exists({ organizationId: org._id }).session(session))
          throw new DemoError('Existing unmarked demo inventory. No overwrite.');
      }
      const { categories, products, movements } = buildRows(index, org, team);
      if (apply) {
        const mark = await collection.updateOne({ ...target, demoInventoryVersion: { $exists: false } },
          { $set: { demoInventoryVersion: 1, ...(index === 0 && { demoAgreementIds: products.slice(0, 8).map(p => p._id) }) } }, { session });
        if (!mark.modifiedCount) throw new DemoError('Demo dataset changed.');
        await Category.insertMany(categories, { session });
        await Product.insertMany(products, { session });
        await Movement.insertMany(movements, { session });
      }
      results.push({ name: def.name, categories: categories.length, products: products.length, movements: movements.length });
    }
    return results;
  }
  console.table(apply ? await mongoose.connection.transaction(seed) : await seed(null));
}

runCLI(import.meta.url, seedInventory);
