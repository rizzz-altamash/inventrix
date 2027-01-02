import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import mongoose from 'mongoose';
import InventoryMovement from '@/models/InventoryMovement';
import { financialReport, MovementLedger } from '@/lib/financialReport';
import Product from '@/models/Product';

export async function GET(request) {
  try {
    const { scope, denied } = await authorize('admin', request);
    if (denied) return denied;
    const report = await mongoose.connection.transaction(async session => {
      const end = new Date();
      const start = new Date(end.getTime() - 30 * 86400000);
      const products = await Product.find(scope.match)
        .select('status name price costPrice currentStock minimumStock createdAt valuationSince')
        .session(session).lean();
      const rows = InventoryMovement.find({
        ...scope.match, timestamp: { $gte: start, $lt: end }
      }).select('productId type reason quantity previousStock newStock timestamp cost')
        .sort({ timestamp: -1, _id: -1 }).session(session).lean();
      const ledger = new MovementLedger(scope.currency, start, end);
      for await (const row of rows) ledger.add(row);
      return financialReport(products, ledger, scope.currency, start, end);
    }, { readConcern: { level: 'snapshot' } });
    return NextResponse.json(report, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    console.error('Failed to fetch report data');
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}