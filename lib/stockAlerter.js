import { sendStockAlert } from './mailer.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import Membership from '../models/Membership.js';
import lowStockTemplate from './lowStockTemplate.js';

async function alertRecipients(scope) {
  const readers = [{ role: 'admin' }, { role: 'staff', permissions: 'view_inventory' }];
  if (scope.legacy) {
    return User.find({
      organizationAccount: { $ne: true }, isActive: true, $or: readers,
      'preferences.receiveLowStockAlerts': true
    }).select('email');
  }

  const ids = await Membership.distinct('userId', {
    ...scope.match, status: 'approved', $or: readers,
    'notificationPreferences.receiveLowStockAlerts': true
  });
  return User.find({
    _id: { $in: ids }, organizationAccount: true, emailVerified: true, isActive: true
  }).select('email');
}

async function checkStockLevels(scope) {
  const lowStockProducts = await Product.find({
    ...scope.match,
    $expr: {
      $lte: ['$currentStock', '$minimumStock'],
    },
  });

  if (lowStockProducts.length === 0) {
    return;
  }

  const usersToNotify = await alertRecipients(scope);

  const userEmails = usersToNotify.map((user) => user.email);

  if (userEmails.length === 0) {
    return;
  }

  for (const product of lowStockProducts) {
    const subject =
      product.currentStock === 0
        ? `Out of Stock: ${product.name} | Inventrix`
        : `Low Stock Alert: ${product.name} | Inventrix`;

    const html = lowStockTemplate(product);

    for (const email of userEmails) {
      if (
        process.env.NODE_ENV === 'production' &&
        email.endsWith('@abcd.com')
      ) {
        continue;
      }

      try {
        await sendStockAlert(email, subject, html);
      } catch {
        console.error('Stock alert delivery failed');
      }
    }
  }
}

export default checkStockLevels;
