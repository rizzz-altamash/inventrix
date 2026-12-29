import { isLow, stockValue } from '../../lib/stockRules.js';

export function dashboardSummary(products) {
  const low = products.filter(isLow);
  const empty = products.filter(product => product.currentStock === 0);
  const half = low.filter(product => product.currentStock <= product.minimumStock / 2);
  const total = stockValue(products);
  const top = [...products]
    .sort((a, b) => b.currentStock * b.price - a.currentStock * a.price)
    .slice(0, 4)
    .map(product => ({
      id: product._id, name: product.name, units: product.currentStock, value: stockValue([product])
    }));
  return { low, empty, half, total, top };
}
