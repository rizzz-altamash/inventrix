import { randomUUID } from 'node:crypto';
import { after } from 'next/server.js';
import { stockState } from './stockRules.js';
import { isDemoEmail } from './demoAccounts.js';
import Organization from '../models/Organization.js';
import { sendStockAlert } from './mailer.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import Membership from '../models/Membership.js';
import lowStockTemplate from './lowStockTemplate.js';

// This field is committed atomically with stock. A newer state supersedes stale mail.
export function alertChange(before, stock, minimum, demo = false) {
  const state = stockState(stock, minimum);
  if (demo || state === before) return {};
  if (state === 'healthy' || before === 'out' && state === 'low') return { stockAlert: null };
  return { stockAlert: { state, due: new Date() } };
}

async function alertRecipients(scope, sent) {
  const readers = [{ role: 'admin' }, { role: 'staff', permissions: 'view_inventory' }];
  const ids = await Membership.distinct('userId', {
    ...scope.match, status: 'approved', $or: readers,
    'notificationPreferences.receiveLowStockAlerts': true
  });
  return User.find({
    _id: { $in: ids, $nin: sent }, organizationAccount: true, emailVerified: true, isActive: true
  }).select('email').limit(6).lean();
}

// Each claim processes at most five recipients. Lease expiry recovers interrupted invocations.
export async function deliverStockAlert(scope, productId) {
  if (scope.publicDemo) return;
  const lease = randomUUID();
  const product = await Product.findOneAndUpdate({
    ...scope.match, ...(productId && { _id: productId }), status: 'active',
    'stockAlert.due': { $lte: new Date() }
  }, { $set: { 'stockAlert.lease': lease, 'stockAlert.due': new Date(Date.now() + 120000) } },
  { new: true, sort: { 'stockAlert.due': 1 } }).select('+stockAlert').lean();
  if (!product) return;
  const filter = { ...scope.match, _id: product._id, status: 'active', 'stockAlert.lease': lease };
  const clear = () => Product.updateOne(filter, { $unset: { stockAlert: 1 } });
  const job = product.stockAlert;
  if (job.state !== stockState(product.currentStock, product.minimumStock) ||
      !await Organization.exists({ _id: scope.match.organizationId, status: 'active', publicDemo: { $ne: true } }))
    return clear();
  // Give each eligible address a turn before retrying failed addresses.
  const deferred = job.deferred ?? [];
  const users = await alertRecipients(scope, [...(job.sent ?? []), ...deferred]);
  const subject = (job.state === 'out' ? 'Out of Stock: ' : 'Low Stock Alert: ') + product.name + ' | Inventrix';
  let failed = deferred.length > 0;
  for (const user of users.slice(0, 5)) {
    if (!await Product.exists(filter)) return;
    try {
      if (!isDemoEmail(user.email) && !user.email.endsWith('@abcd.com')) {
        const result = await sendStockAlert(user.email, subject, lowStockTemplate(product));
        if (!result?.accepted?.length) throw new Error();
      }
    } catch {
      failed = true;
      await Product.updateOne(filter, { $addToSet: { 'stockAlert.deferred': user._id } });
      console.error('Stock alert delivery failed');
      continue;
    }
    await Product.updateOne(filter, { $addToSet: { 'stockAlert.sent': user._id } });
  }
  if (!failed && users.length <= 5) return clear();
  const more = users.length > 5;
  const attempts = (job.attempts ?? 0) + Number(!more);
  const delay = !more ? Math.min(3600, 60 * 2 ** Math.min(6, attempts - 1)) : 0;
  await Product.updateOne(filter, {
    $set: { 'stockAlert.due': new Date(Date.now() + delay * 1000), 'stockAlert.attempts': attempts },
    $unset: { 'stockAlert.lease': 1, ...(!more && { 'stockAlert.deferred': 1 }) }
  });
}

export default function scheduleStockAlert(scope, productId) {
  if (scope.publicDemo) return;
  try {
    after(async () => {
      try { await deliverStockAlert(scope, productId); }
      catch { console.error('Stock alert processing deferred'); }
    });
  } catch {
    // Outside a Next.js request the durable job remains eligible for a later refresh.
    console.error('Stock alert scheduling deferred');
  }
}
