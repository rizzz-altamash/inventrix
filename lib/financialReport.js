import { count, isLow, stockValue, minorUnits, validPrice as money } from './stockRules.js';

const round = n => Math.round(n * 100) / 100;

// Consume newest-first movements, retaining only the two ends of each chain.
export class MovementLedger {
  byProduct = new Map();
  saleCount = 0;
  valid = true;
  sold = 0;
  spent = 0;
  returnedUnits = 0;
  hasReturns = false;

  constructor(currency, start, end) {
    Object.assign(this, { currency, start, end });
  }

  add(m) {
    if (!(m.timestamp >= this.start && m.timestamp < this.end)) return;
    const key = String(m.productId);
    const chain = this.byProduct.get(key) ?? { closing: m.newStock, opening: m.newStock, continuous: true };
    chain.continuous &&= chain.opening === m.newStock && count(m.previousStock);
    chain.opening = m.previousStock;
    chain.firstType = m.type;
    this.byProduct.set(key, chain);
    if (m.type === 'in' && m.reason === 'return') {
      this.hasReturns = true;
      this.returnedUnits += m.quantity;
    }
    if (m.type !== 'out' || m.reason !== 'sale') return;
    this.saleCount++;
    this.valid &&= Boolean(this.currency) && m.cost?.currency === this.currency &&
      money(m.cost.unitPrice) && money(m.cost.unitCost) && count(m.previousStock) &&
      count(m.newStock) && count(m.quantity) && m.quantity > 0 && m.previousStock - m.newStock === m.quantity;
    if (this.valid) {
      this.sold += minorUnits(m.cost.unitPrice) * m.quantity;
      this.spent += minorUnits(m.cost.unitCost) * m.quantity;
      this.valid = Number.isSafeInteger(this.sold) && Number.isSafeInteger(this.spent);
    }
  }
}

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

  const ledger = movements instanceof MovementLedger ? movements : new MovementLedger(currency, start, end);
  if (ledger !== movements) for (const row of movements) ledger.add(row);
  const { byProduct, saleCount, returnedUnits } = ledger;
  const known = ledger.valid && saleCount > 0;
  const revenue = known ? ledger.sold / 100 : null;
  const cogs = known ? ledger.spent / 100 : null;
  const grossProfit = known ? round(revenue - cogs) : null;

  // Reconstruct the opening balance only for a continuous ledger with stable costs.
  // Cost edits and archive/restore operations invalidate the affected window.
  const activeIds = new Set(active.map(p => String(p._id)));
  let opening = 0;
  const complete = priced && products.every(p => {
    if (!p.valuationSince || !p.createdAt) return false;
    if (p.status !== 'active') return p.valuationSince < start;
    if (p.valuationSince >= start && p.valuationSince > p.createdAt) return false;
    const chain = byProduct.get(String(p._id));
    if (chain && (!chain.continuous || chain.closing !== p.currentStock)) return false;
    const units = chain ? chain.opening : p.currentStock;
    if (p.createdAt >= start && (chain?.firstType !== 'adjustment' || units !== 0)) return false;
    opening += units * minorUnits(p.costPrice);
    return true;
  }) && [...byProduct.keys()].every(id => activeIds.has(id));
  const averageCost = complete && Number.isSafeInteger(opening) ? (opening + minorUnits(inventoryCost)) / 200 : null;
  const ratios = known && averageCost > 0 && !ledger.hasReturns;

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
    currency, start, end, saleCount, activeCount: active.length,
    keyMetrics: {
      totalValue, inventoryCost, potentialProfit: priced ? round(totalValue - inventoryCost) : null,
      lowStockCount: low.length, outOfStock: low.filter(p => p.currentStock === 0).length,
      revenue, cogs, grossProfit, grossMargin: revenue > 0 ? grossProfit / revenue * 100 : null,
      returnedUnits,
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
