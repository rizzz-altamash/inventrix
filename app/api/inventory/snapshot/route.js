import mongoose from 'mongoose';
import { authorize } from '@/lib/authorization';
import Product from '@/models/Product';
import Movement from '@/models/InventoryMovement';
import scheduleStockAlert from '@/lib/stockAlerter';
import { pageSize, maxRows, maxBytes } from '@/lib/workspace';

// One read-only snapshot for every page. Never retry a transaction after emitting rows.
export async function GET(request) {
  const { scope, denied, admin } = await authorize('view_inventory', request);
  if (denied) return denied;
  scheduleStockAlert(scope);
  const encoder = new TextEncoder();
  let cancelled = false;
  const stream = new ReadableStream({
    cancel() { cancelled = true; },
    async start(controller) {
      let session, bytes = 0;
      const deadline = Date.now() + 40000;
      const emit = value => {
        const chunk = encoder.encode(JSON.stringify(value) + '\n');
        bytes += chunk.byteLength;
        if (bytes > maxBytes) throw new RangeError();
        controller.enqueue(chunk);
      };
      try {
        session = await mongoose.startSession();
        session.startTransaction({ readConcern: { level: 'snapshot' }, readPreference: 'primary' });
        const totals = {};
        const sources = [
          ['products', Product, { ...scope.match, status: 'active' }, '-costPrice -stockAlert',
            scope.reference('category', 'name color'), 'createdBy'],
          ['movements', Movement, scope.match, '-cost', scope.reference('productId', 'name sku'), 'userId']
        ];
        for (const [key, Model, query] of sources) {
          const total = await Model.countDocuments(query).session(session);
          if (total > maxRows) throw new RangeError();
          totals[key] = total;
        }
        for (const [key, Model, query, privateField, ref, actor] of sources) {
          const total = totals[key];
          const user = await scope.userReference(actor);
          let cursor;
          for (let offset = 0; offset < total; offset += pageSize) {
            if (cancelled || request.signal.aborted || Date.now() > deadline) throw new Error();
            const rows = await Model.find({ ...query, ...(cursor && { _id: { $lt: cursor } }) })
              .select(admin ? (key === 'products' ? '-stockAlert' : '') : privateField)
              .sort({ _id: -1 }).limit(pageSize).session(session).lean();
            if (rows.length !== Math.min(pageSize, total - offset)) throw new Error();
            cursor = rows.at(-1)._id;
            for (const field of [ref, user]) {
              await Model.populate(rows, { ...field, options: { session, lean: true } });
            }
            emit({ key, offset, rows });
          }
        }
        await session.commitTransaction();
        emit({ complete: totals });
      } catch (error) {
        if (!cancelled && !request.signal.aborted) {
          controller.enqueue(encoder.encode(JSON.stringify({ error: error instanceof RangeError ? 'capacity' : 'retry' }) + '\n'));
        }
      } finally {
        if (!cancelled) controller.close();
        await session?.endSession();
      }
    }
  });
  return new Response(stream, { headers: {
    'Content-Type': 'application/x-ndjson', 'Cache-Control': 'private, no-store, no-transform'
  } });
}
