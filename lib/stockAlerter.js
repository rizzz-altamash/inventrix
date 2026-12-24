import { sendStockAlert } from './mailer';
import Product from '@/models/Product';
import User from '@/models/User';
import lowStockTemplate from './lowStockTemplate';

async function checkStockLevels() {
  const lowStockProducts = await Product.find({
    $expr: {
      $lte: ['$currentStock', '$minimumStock'],
    },
  });

  if (lowStockProducts.length === 0) {
    return;
  }

  const usersToNotify = await User.find({
    isActive: true,
    $or: [{ role: 'admin' }, { role: 'staff', permissions: 'view_inventory' }],
    'preferences.receiveLowStockAlerts': true,
  }).select('email');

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
