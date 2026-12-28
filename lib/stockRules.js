export const reasons = {
  in: ['purchase', 'return', 'production', 'other'],
  out: ['sale', 'damaged', 'expired', 'theft', 'lost', 'consumption', 'other'],
  transfer: ['transfer_in', 'transfer_out'],
  adjustment: ['count_adjustment']
};

export function stockState(stock, minimum) {
  return stock === 0 ? 'out' : stock <= minimum ? 'low' : 'healthy';
}

export const isLow = product => stockState(product.currentStock, product.minimumStock) !== 'healthy';

// Catalog prices use at most two decimal places. Never truncate legacy values.
export const minorUnits = value => Math.round(value * 100);
export const validPrice = value => Number.isFinite(value) && value >= 0 &&
  Number.isSafeInteger(minorUnits(value)) && minorUnits(value) / 100 === value;

export function stockValue(products) {
  let total = 0;
  for (const p of products) {
    if (!validPrice(p.price) || !count(p.currentStock)) return null;
    total += minorUnits(p.price) * p.currentStock;
    if (!Number.isSafeInteger(total)) return null;
  }
  return total / 100;
}

export const count = n => Number.isSafeInteger(n) && n >= 0;
export const locationKeys = ['warehouse', 'from', 'to', 'zone', 'shelf'];

export function stockAfter(stock, { type, quantity, reason }) {
  if (!count(stock) || !count(quantity) || (type !== 'adjustment' && quantity === 0))
    throw new Error('Enter a whole quantity. Only an adjustment can be zero.');
  if (typeof type !== 'string' || !Object.hasOwn(reasons, type) || !reasons[type].includes(reason))
    throw new Error('Choose a valid reason for this movement.');
  const add = type === 'in' || reason === 'transfer_in';
  const next = type === 'adjustment' ? quantity : stock + (add ? quantity : -quantity);
  if (!count(next)) throw new Error('Insufficient or invalid stock.');
  return next;
}

export function validateMovement(body) {
  const text = (v, max) => typeof v === 'string' && v.length <= max;
  const { reference, notes, location, expectedStock, type } = body;
  if (reference !== undefined && !text(reference, 100)) throw new Error('Reference limit is 100 characters.');
  if (notes !== undefined && !text(notes, 500)) throw new Error('Notes limit is 500 characters.');
  if (location !== undefined && !text(location, 100) && !(location && typeof location === 'object' &&
      !Array.isArray(location) && Object.entries(location).every(([k, v]) => locationKeys.includes(k) && text(v, 100))))
    throw new Error('Invalid location. Use up to 100 characters per field.');
  if (type === 'adjustment' ? !count(expectedStock) : expectedStock !== undefined)
    throw new Error('Check the expected stock before adjusting.');
}

export function signedChange({ previousStock, newStock }) {
  const delta = newStock - previousStock;
  return count(previousStock) && count(newStock) ? (delta > 0 ? '+' : '') + delta : '—';
}
