import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { validFields, validId } from '@/lib/inventoryScope';
import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Product from '../../../../models/Product';
import InventoryMovement from '../../../../models/InventoryMovement';
import checkStockLevels from '../../../../lib/stockAlerter';

class MovementError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function POST(request) {
  try {
    const { scope, denied, user, admin } = await authorize('manage_inventory', request);
    if (denied) return denied;

    if (!scope.legacy && request.headers?.get('X-Legacy-Queue') === '1') {
      return NextResponse.json({ message: 'Legacy sync paused' }, { status: 409 });
    }

    const body = await request.json();
    if (!validFields(body) || !validId(body.productId)) {
      return NextResponse.json({ message: 'Invalid movement' }, { status: 400 });
    }
    const { productId, type, quantity, reason, reference, notes, location } = body;

    if (!['in', 'out', 'transfer', 'adjustment'].includes(type) ||
        !Number.isSafeInteger(quantity) || quantity < 1) {
      return NextResponse.json({ message: 'Choose a movement type and a positive whole quantity.' }, { status: 400 });
    }

    // A lost response can be retried from another tab or after a new login.
    // Bind the receipt to server-resolved ownership, never a browser-supplied tenant.
    const operationId = request.headers?.get('Idempotency-Key');
    if (operationId && (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(operationId) ||
        !request.headers.get('X-Inventrix-Workspace') ||
        (type === 'adjustment' && !Number.isSafeInteger(body.expectedStock)))) {
      throw new MovementError('Invalid queued movement');
    }
    const receipts = operationId && mongoose.connection.collection('movementreceipts');
    const receiptId = operationId && [user.id, scope.legacy ? 'legacy' : user.organizationId, operationId].join(':');
    const digest = operationId && createHash('sha256').update(JSON.stringify([
      productId, type, quantity, reason, reference, notes, location, body.expectedStock
    ])).digest('hex');

    // MongoDB retries write conflicts by rerunning the complete read/modify/write.
    // Keep notifications and response handling outside this callback.
    const commit = async session => {
      if (receipts) {
        const prior = await receipts.findOne({ _id: receiptId }, { session });
        if (prior) return { prior };
      }
      const filter = { ...scope.match, _id: productId };
      const product = await Product.findOne(filter, null, { session });
      if (!product) throw new MovementError('Product not found', 404);
      const previousStock = product.currentStock;
      if (operationId && type === 'adjustment' && previousStock !== body.expectedStock) {
        throw new MovementError('Stock changed. Review the count before adjusting.', 409);
      }
      const newStock = type === 'adjustment' ? quantity :
        previousStock + (type === 'in' ? quantity : -quantity);
      if (newStock < 0) throw new MovementError('Insufficient stock for this operation');
      if (!Number.isSafeInteger(newStock)) throw new MovementError('Invalid stock level');

      const movement = scope.create(InventoryMovement, {
        productId, type, quantity, previousStock, newStock, reason, reference, notes,
        location: typeof location === 'string' ? { warehouse: location } : location,
        userId: user.id
      });
      if (receipts) {
        await receipts.insertOne({
          _id: receiptId, digest, movementId: movement._id, newStock
        }, { session });
      }
      await movement.save({ session });
      const update = { currentStock: newStock, updatedBy: user.id, updatedAt: new Date() };
      if (type === 'in') update.lastRestocked = new Date();
      if (type === 'out') {
        update.totalSold = (product.totalSold || 0) + quantity;
        update.lastSold = new Date();
      }
      const changed = await Product.findOneAndUpdate(
        { ...filter, currentStock: previousStock }, update, { session, runValidators: true }
      );
      if (!changed) throw new MovementError('Stock changed. Refresh and try again.', 409);
      return { movement, newStock, totalSold: update.totalSold };
    };

    let result;
    try {
      result = await mongoose.connection.transaction(commit, { readPreference: 'primary' });
    } catch (error) {
      if (!receipts || error.code !== 11000) throw error;
      const prior = await receipts.findOne({ _id: receiptId });
      if (!prior) throw error;
      result = { prior };
    }
    if (result.prior) {
      if (result.prior.digest !== digest) throw new MovementError('Conflicting movement ID.', 409);
      return NextResponse.json({
        operationId, replayed: true, newStock: result.prior.newStock, movementId: result.prior.movementId
      });
    }
    const { movement, newStock, totalSold } = result;

    // A failed optional lookup must not turn a committed movement into a retry.
    try {
      // The transaction has ended. Use a fresh read for optional references.
      movement.$session(null);
      await movement.populate([
        scope.reference('productId', 'name sku'),
        await scope.userReference('userId')
      ]);
    } catch {
      console.error('Movement details unavailable');
    }

    // Check stock levels and send alerts if necessary
    try {
      await checkStockLevels(scope);
    } catch {
      // A notification failure must not prompt a retry of an applied movement.
      console.error('Stock alert processing failed');
    }
    const saved = movement.toObject();
    if (!admin) delete saved.cost;

    return NextResponse.json({
      message: 'Stock updated successfully',
      movement: saved,
      ...(operationId && { operationId, movementId: saved._id }),
      newStock,
      totalSold
    });
  } catch (error) {
    if (error instanceof MovementError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof mongoose.Error.ValidationError) {
      return NextResponse.json({ message: 'Invalid movement details' }, { status: 400 });
    }
    console.error('Error in POST /api/inventory/movement');
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { scope, denied, admin } = await authorize('view_inventory', request);
    if (denied) return denied;

    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');
    const limit = parseInt(searchParams.get('limit')) || 50;
    const page = parseInt(searchParams.get('page')) || 1;

    const query = { ...scope.match };
    if (productId) {
      if (!validId(productId) || !await Product.exists({ ...scope.match, _id: productId })) {
        return NextResponse.json({ message: 'Product not found' }, { status: 404 });
      }
      query.productId = productId;
    }

    const skip = (page - 1) * limit;

    const movements = await InventoryMovement.find(query)
      .select(admin ? '' : '-cost')
      .populate(scope.reference('productId', 'name sku'))
      .populate(await scope.userReference('userId'))
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit);

    const total = await InventoryMovement.countDocuments(query);

    return NextResponse.json({
      movements,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch {
    console.error('Error fetching movements');
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}