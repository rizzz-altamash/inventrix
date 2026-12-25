import { z } from 'zod';

const sku = z.string().regex(/^[A-Z0-9-]{1,64}$/);
const chunk = z.string().regex(/^[a-f0-9]{64}$/);
const count = z.number().int().nonnegative();
export const chatInput = z.union([
  z.strictObject({ question: z.string().trim().min(1).max(500) }),
  z.strictObject({ sku, chunk })
]);

export const excerpt = z.strictObject({ quote: z.string().min(1).max(2000) });
export const answer = z.strictObject({
  status: z.enum(['ok', 'partial', 'insufficient', 'not_found', 'clarify', 'denied']),
  text: z.string().max(12000),
  retrieved: z.iso.datetime().nullable(),
  products: z.array(z.strictObject({
    sku, name: z.string().max(100), currentStock: count, minimumStock: count
  })).max(20),
  sources: z.array(z.strictObject({
    sku, chunk, supplier: z.string().max(160), version: count, page: count,
    comparison: z.enum(['over', 'within', 'uncertain']).nullable()
  })).max(6)
});
