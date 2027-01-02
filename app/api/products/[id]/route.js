import mongoose from 'mongoose';
import { lockCategory } from '@/lib/categoryRelations';
import { reserveInventoryKey } from '@/lib/inventoryKeys';
import { validFields, validId } from '@/lib/inventoryScope';
import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Product from '../../../../models/Product';
import scheduleStockAlert, { alertChange } from '@/lib/stockAlerter';
import { stockState } from '@/lib/stockRules';
import { productPatch } from '@/lib/productRules';

// GET single product
export async function GET(request, { params }) {
  try {
    const { scope, denied, admin } = await authorize('view_inventory', request);
    if (denied) return denied;

    const { id } = await params;
    if (!validId(id)) return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    const product = await Product.findOne({ ...scope.match, _id: id, status: 'active' })
      .select(admin ? '' : '-costPrice')
      .populate(scope.reference('category', 'name color'))
      .populate(await scope.userReference('createdBy'))
      .populate(await scope.userReference('updatedBy'));

    if (!product) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch {
    console.error('Error fetching product');
    return NextResponse.json(
      { message: 'Error fetching product' },
      { status: 500 }
    );
  }
}

// UPDATE product
export async function PUT(request, { params }) {
  try {
    const { scope, denied, user, admin } = await authorize('manage_inventory', request);
    if (denied) return denied;

    const { id } = await params;
    const body = await request.json();
    if (!validFields(body) || ('sku' in body && typeof body.sku !== 'string')) {
      return NextResponse.json({ message: 'Invalid product update' }, { status: 400 });
    }
    if (!admin && Object.hasOwn(body, 'costPrice')) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    if (!validId(id)) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }
    const filter = { ...scope.match, _id: id, status: 'active' };
    const current = await Product.findOne(filter);
    if (!current) return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    if ('category' in body && !await scope.hasCategory(body.category)) {
      return NextResponse.json({ message: 'Category not found' }, { status: 404 });
    }

    if ('currentStock' in body || 'expectedStock' in body)
      return NextResponse.json({ message: 'Use Inventory to adjust stock.' }, { status: 400 });
    const parsed = productPatch.safeParse(body);
    if (!parsed.success) return NextResponse.json({ message: 'Invalid product fields.' }, { status: 400 });

    // Keep a concurrent threshold change from invalidating this merged state.
    filter.minimumStock = current.minimumStock;
    filter.maximumStock = current.maximumStock;
    const before = stockState(current.currentStock, current.minimumStock);
    const costChanged = 'costPrice' in parsed.data && parsed.data.costPrice !== current.costPrice;
    if ('minimumStock' in parsed.data) filter.currentStock = current.currentStock;
    current.set(parsed.data);
    await current.validate();
    const transition = alertChange(before, current.currentStock, current.minimumStock, scope.publicDemo);
    const update = session => Product.findOneAndUpdate(filter, {
      ...transition, ...(costChanged && { valuationSince: new Date() }),
      ...parsed.data, updatedBy: user.id, updatedAt: new Date()
    }, { new: true, runValidators: true, session }).select(admin ? '' : '-costPrice')
      .populate(scope.reference('category', 'name color'));
    const product = parsed.data.category || parsed.data.sku ? await mongoose.connection.transaction(async session => {
      if (parsed.data.sku) await reserveInventoryKey(scope, session, 'sku', parsed.data.sku, id);
      if (parsed.data.category) await lockCategory(scope, parsed.data.category, session);
      return update(session);
    }) : await update(null);
    if (!product) return NextResponse.json({ message: 'Product changed. Refresh and retry.' }, { status: 409 });
    if (transition.stockAlert) scheduleStockAlert(scope, id);
    return NextResponse.json(product);
  } catch (error) {
    const message = error.code === 11000 ? 'SKU already reserved.' : 'Check product fields and stock thresholds.';
    return NextResponse.json({ message }, { status: 400 });
  }
}

async function changeArchive(request, context, restore) {
  try {
    const { scope, denied, user } = await authorize('manage_inventory', request);
    if (denied) return denied;
    if (restore) {
      const body = await request.json().catch(() => null);
      if (body?.action !== 'restore' || Object.keys(body).length !== 1)
        return NextResponse.json({ message: 'Expected a restore action.' }, { status: 400 });
    }
    const { id } = await context.params;
    const filter = { ...scope.match, _id: id, status: restore ? 'archived' : 'active' };
    const product = validId(id) && await Product.findOne(filter);
    if (!product) return NextResponse.json({ message: 'Product unavailable.' }, { status: 404 });
    if (restore) {
      if (!await scope.hasCategory(String(product.category)))
        return NextResponse.json({ message: 'Original category unavailable.' }, { status: 409 });
      await product.validate();
    }
    const status = restore ? 'active' : 'archived';
    const changed = await Product.updateOne(filter, {
      $set: { status, updatedBy: user.id, updatedAt: new Date(), valuationSince: new Date() },
      $unset: { stockAlert: 1 }
    });
    if (!changed.modifiedCount) return NextResponse.json({ message: 'Product changed.' }, { status: 409 });
    return NextResponse.json({ status });
  } catch (error) {
    return NextResponse.json({ message: 'Could not change archive status.' },
      { status: error.name === 'ValidationError' ? 400 : 500 });
  }
}

export function DELETE(request, context) {
  return changeArchive(request, context, false);
}

export function PATCH(request, context) {
  return changeArchive(request, context, true);
}
