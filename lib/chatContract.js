import { z } from 'zod';

const sku = z.string().regex(/^[A-Z0-9-]{1,64}$/);
const chunk = z.string().regex(/^[a-f0-9]{64}$/);
const count = z.number().int().nonnegative();
const question = z.strictObject({ question: z.string().trim().min(1).max(500) });
const source = z.strictObject({ sku, chunk });
export const chatInput = z.union([question, source]);

const demo = z.array(sku).min(1).max(8).refine(rows => new Set(rows).size === rows.length);
const filename = z.string().min(5).max(120).regex(/^[^/\\:\x00-\x1f]+\.pdf$/i);
const documentId = z.string().regex(/^[a-f0-9]{32}$/);
export const uploadInput = z.strictObject({ filename, pdf: z.string().max(2796204).startsWith('JVBER') });
export const uploaded = z.strictObject({
  document: documentId, filename, pages: count.min(1).max(24), chunks: count.min(1).max(32),
  expires: count
});
export const workspaceInput = z.union([
  z.strictObject({ revoke: documentId }),
  z.strictObject({ documents: z.array(documentId).min(1).max(3), verify: z.literal(true) }),
  question.extend({ documents: z.array(documentId).min(1).max(3) }),
  chatInput, question.extend({ demo }), source.extend({ demo }),
  z.strictObject({ demo, prepare: z.literal(true) }),
  z.strictObject({ demo: z.array(sku).length(1), preview: z.literal(true) })
]);
export const prepared = z.strictObject({ ready: demo, chunks: count.max(40) });
export const preview = z.strictObject({ pdf: z.base64().max(60000).startsWith('JVBER') });

export const excerpt = z.strictObject({ quote: z.string().min(1).max(2000) });
export const answer = z.strictObject({
  status: z.enum(['ok', 'partial', 'insufficient', 'not_found', 'clarify', 'denied']),
  text: z.string().max(12000),
  retrieved: z.iso.datetime().nullable(),
  products: z.array(z.strictObject({
    sku, name: z.string().max(100), currentStock: count, minimumStock: count
  })).max(20),
  sources: z.array(z.strictObject({
    sku, chunk, quote: excerpt.shape.quote, supplier: z.string().max(160), version: count, page: count,
    comparison: z.enum(['over', 'within', 'uncertain']).nullable()
  })).max(6)
});

export const demoAnswer = answer.extend({
  sources: z.array(answer.shape.sources.element).max(8),
  route: z.enum(['STRUCTURED', 'SEMANTIC', 'HYBRID', 'REFUSAL', 'APPLICATION_HELP', 'CLARIFICATION'])
});

export const pdfAnswer = answer.extend({
  products: answer.shape.products.max(10),
  sources: z.array(z.strictObject({
    document: documentId, filename, page: count.min(1).max(24), chunk, quote: excerpt.shape.quote
  })).max(10)
});
