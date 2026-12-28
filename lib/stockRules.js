export const reasons = {
  in: ['purchase', 'return', 'production', 'other'],
  out: ['sale', 'damaged', 'expired', 'theft', 'lost', 'consumption', 'other'],
  transfer: ['transfer_in', 'transfer_out'],
  adjustment: ['count_adjustment']
};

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
