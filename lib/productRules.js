import { z } from 'zod';

import { validPrice } from './stockRules.js';

const text = max => z.string().max(max);

const number = z.union([z.number(), z.string().trim().regex(/^\d+(?:\.\d+)?$/).transform(Number)])
  .pipe(z.number().nonnegative().refine(validPrice, 'Use at most two decimal places.'));
const stock = z.union([z.number(), z.string().trim().regex(/^\d+$/).transform(Number)])
  .pipe(z.int().nonnegative());
const details = z.strictObject({
  name: z.string().trim().min(1).max(100),
  sku: z.string().trim().regex(/^[a-zA-Z0-9-]{1,64}$/).toUpperCase(),
  category: z.string().regex(/^[0-9a-f]{24}$/i),
  description: text(1000).optional(), brand: text(200).optional(),
  barcode: text(100).optional(), subCategory: text(100).optional(),
  price: number, costPrice: number, minimumStock: stock, maximumStock: stock,
  supplier: z.strictObject({
    name: text(200).optional(), contactEmail: text(254).optional(),
    contactPhone: text(50).optional(), address: text(500).optional()
  }).optional(),
  location: z.strictObject({
    warehouse: text(100).optional(), zone: text(100).optional(),
    shelf: text(100).optional(), bin: text(100).optional()
  }).optional()
});
export const productPatch = details.partial().refine(value => Object.keys(value).length > 0);
export const productCreate = details.extend({
  currentStock: stock.default(0), minimumStock: stock.default(10), maximumStock: stock.default(1000)
}).refine(p => p.minimumStock < p.maximumStock, 'Minimum stock must be below maximum stock.');
