import { count, stockState } from '../lib/stockRules.js';

export function productStock({ currentStock, minimumStock, maximumStock }) {
  const state = !count(currentStock) || (currentStock !== 0 && !count(minimumStock))
    ? 'unknown' : stockState(currentStock, minimumStock);
  const percent = count(currentStock) && count(maximumStock) && maximumStock > 0
    ? Math.min(100, currentStock / maximumStock * 100) : null;
  return { state, percent };
}
