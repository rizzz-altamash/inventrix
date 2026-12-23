// lib/stockAlerter.js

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
    role: { $in: ['admin', 'staff'] },
    'preferences.receiveLowStockAlerts': true,
  });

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
        const response = await fetch(
          `${process.env.NEXTAUTH_URL}/api/alerts`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              to: email,
              subject,
              html,
            }),
          }
        );

        if (!response.ok) {
          throw new Error(`Email API returned ${response.status}`);
        }

        console.log(
          `Stock alert sent for ${product.name}`
        );
      } catch (error) {
        console.error(
          `Failed to send alert for ${product.name}:`,
          error.message
        );
      }
    }
  }
}

export default checkStockLevels;
