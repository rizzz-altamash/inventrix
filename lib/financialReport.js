import { count, isLow, stockValue, minorUnits, validPrice as money } from './stockRules.js';

const round = n => Math.round(n * 100) / 100;

// Half-open period. Include sales even if their product was subsequently archived.
// Returns are physical receipts, with no inferred refund or reversal.
export function financialReport(products, movements, currency, start, end) {
  const active = products.filter(p => p.status === 'active');
  const low = active.filter(isLow).sort((a, b) => a.currentStock - b.currentStock);
  const stock = stockValue(active);
  const cost = stockValue(active.map(p => ({ price: p.costPrice, currentStock: p.currentStock })));
  const priced = Boolean(currency) && stock !== null && cost !== null;
  const values = priced ? active.map(p => ({
    name: p.name, currentStock: p.currentStock, minimumStock: p.minimumStock,
    totalValue: minorUnits(p.price) * p.currentStock / 100, totalProfit: (minorUnits(p.price) - minorUnits(p.costPrice)) * p.currentStock / 100
  })).sort((a, b) => b.totalValue - a.totalValue) : [];
  const totalValue = priced ? stock : null;
  const inventoryCost = priced ? cost : null;

  const period = movements.filter(m => m.timestamp >= start && m.timestamp < end);
  const sales = period.filter(m => m.type === 'out' && m.reason === 'sale');
  const returns = period.filter(m => m.type === 'in' && m.reason === 'return');
  const validSales = Boolean(currency) && sales.length > 0 && sales.every(m =>
    m.cost?.currency === currency && money(m.cost.unitPrice) && money(m.cost.unitCost) && count(m.previousStock) && count(m.newStock) &&
    count(m.quantity) && m.quantity > 0 && m.previousStock - m.newStock === m.quantity);
  const salesTotal = key => validSales ? stockValue(sales.map(m => ({
    price: m.cost[key], currentStock: m.quantity
  }))) : null;
  const sold = salesTotal('unitPrice'), spent = salesTotal('unitCost');
  const known = sold !== null && spent !== null;
  const revenue = known ? sold : null;
  const cogs = known ? spent : null;
  const grossProfit = known ? round(revenue - cogs) : null;

  // Reconstruct the opening balance only for a continuous ledger with stable costs.
  // Cost edits and archive/restore operations invalidate the affected window.
  const byProduct = new Map();
  for (const m of period) {
    const key = String(m.productId);
    if (!byProduct.has(key)) byProduct.set(key, []);
    byProduct.get(key).push(m);
  }
  const activeIds = new Set(active.map(p => String(p._id)));
  let opening = 0;
  const complete = priced && products.every(p => {
    if (!p.valuationSince || !p.createdAt) return false;
    if (p.status !== 'active') return p.valuationSince < start;
    if (p.valuationSince >= start && p.valuationSince > p.createdAt) return false;
    const rows = byProduct.get(String(p._id)) ?? [];
    let units = p.currentStock;
    for (const m of rows) {
      if (m.newStock !== units || !count(m.previousStock)) return false;
      units = m.previousStock;
    }
    if (p.createdAt >= start && (rows.at(-1)?.type !== 'adjustment' || units !== 0)) return false;
    opening += units * minorUnits(p.costPrice);
    return true;
  }) && [...byProduct.keys()].every(id => activeIds.has(id));
  const averageCost = complete && Number.isSafeInteger(opening) ? (opening + minorUnits(inventoryCost)) / 200 : null;
  const ratios = known && averageCost > 0 && !returns.length;

  const slices = values.slice(0, 9).map(p => ({ name: p.name, value: p.totalValue }));
  if (values.length > 9) slices.push({ name: 'Others', value: round(values.slice(9).reduce((s, p) => s + p.totalValue, 0)) });
  const buckets = ['<0%', '0–10%', '10–20%', '20–30%', '30–40%', '40–50%', '50%+']
    .map(name => ({ name, Products: 0, productList: [] }));
  for (const p of active) {
    if (!priced || !p.price) continue;
    const price = BigInt(minorUnits(p.price));
    const profit = price - BigInt(minorUnits(p.costPrice));
    const margin = profit < 0n ? -1 : Number(profit * 100n / price);
    const bucket = buckets[margin < 0 ? 0 : Math.min(6, 1 + Math.floor(margin / 10))];
    bucket.Products++;
    bucket.productList.push(p.name);
  }
  return {
    currency, start, end, saleCount: sales.length, activeCount: active.length,
    keyMetrics: {
      totalValue, inventoryCost, potentialProfit: priced ? round(totalValue - inventoryCost) : null,
      lowStockCount: low.length, outOfStock: low.filter(p => p.currentStock === 0).length,
      revenue, cogs, grossProfit, grossMargin: revenue > 0 ? grossProfit / revenue * 100 : null,
      returnedUnits: returns.reduce((n, m) => n + m.quantity, 0),
      averageCost, gmroi: ratios ? grossProfit / averageCost : null,
      turnover: ratios ? cogs / averageCost : null
    },
    lowStockProducts: low.slice(0, 10).map(({ _id, name, currentStock, minimumStock }) =>
      ({ _id, name, currentStock, minimumStock })),
    productValueDistribution: slices, profitMarginDistribution: buckets,
    profitabilityByProduct: values.sort((a, b) => b.totalProfit - a.totalProfit).slice(0, 10)
  };
}

// Only the stock section can be recalculated from the local active catalog.
// Never replace the server's sales window or its opening inventory evidence.
export function withPendingStock(report, inventory) {
  if (!report || !inventory.complete || !inventory.pending || inventory.issue ||
      inventory.applied !== inventory.pending || !inventory.products) return report;
  const stock = financialReport(inventory.products, [], report.currency, new Date(report.start), new Date(report.end));
  const keyMetrics = { ...report.keyMetrics };
  for (const key of ['totalValue', 'inventoryCost', 'potentialProfit', 'lowStockCount', 'outOfStock']) {
    keyMetrics[key] = stock.keyMetrics[key];
  }
  return { ...report, keyMetrics, provisional: true, activeCount: stock.activeCount,
    lowStockProducts: stock.lowStockProducts, productValueDistribution: stock.productValueDistribution,
    profitabilityByProduct: stock.profitabilityByProduct, profitMarginDistribution: stock.profitMarginDistribution };
}
