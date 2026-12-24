import { validFields, validId } from '@/lib/inventoryScope';
import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Product from '../../../../models/Product';
import InventoryMovement from '../../../../models/InventoryMovement';

// GET single product
export async function GET(request, { params }) {
  try {
    const { scope, denied, admin } = await authorize('view_inventory', request);
    if (denied) return denied;

    const { id } = await params;
    if (!validId(id)) return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    const product = await Product.findOne({ ...scope.match, _id: id })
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

    if (!validId(id) || !await Product.exists({ ...scope.match, _id: id })) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }
    if ('category' in body && !await scope.hasCategory(body.category)) {
      return NextResponse.json({ message: 'Category not found' }, { status: 404 });
    }

    // Check if SKU already exists (excluding current product)
    if (body.sku) {
      const existingProduct = await Product.findOne({ 
        ...scope.match, sku: body.sku.toUpperCase(),
        _id: { $ne: id }
      });
      if (existingProduct) {
        return NextResponse.json(
          { message: 'Product with this SKU already exists' },
          { status: 400 }
        );
      }
    }

    const filter = { ...scope.match, _id: id };
    if ('currentStock' in body) {
      if (!Number.isSafeInteger(body.expectedStock) || body.expectedStock < 0) {
        return NextResponse.json({ message: 'Refresh before changing stock.' }, { status: 409 });
      }
      if (typeof body.currentStock === 'string' && /^\d+$/.test(body.currentStock)) {
        body.currentStock = Number(body.currentStock);
      }
      if (!Number.isSafeInteger(body.currentStock) || body.currentStock < 0) {
        return NextResponse.json({ message: 'Stock must be a non-negative whole number.' }, { status: 400 });
      }
      filter.currentStock = body.expectedStock;
    }
    delete body.expectedStock;
    delete body.totalSold;
    const product = await Product.findOneAndUpdate(
      filter,
      {
        ...body,
        updatedBy: user.id,
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    ).select(admin ? '' : '-costPrice').populate(scope.reference('category', 'name color'));

    if (!product && 'currentStock' in filter) {
      return NextResponse.json({ message: 'Stock changed. Refresh before editing.' }, { status: 409 });
    }
    if (!product) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch {
    console.error('Error updating product');
    return NextResponse.json(
      { message: 'Error updating product' },
      { status: 400 }
    );
  }
}

// DELETE product
export async function DELETE(request, context) {
  const id = (await context.params).id;

  try {
    const { scope, denied } = await authorize('manage_inventory', request);
    if (denied) return denied;

    // Check if product exists
    const product = validId(id) && await Product.exists({ ...scope.match, _id: id });
    if (!product) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }

    // Also delete associated inventory movements
    await InventoryMovement.deleteMany({ ...scope.match, productId: id });
    
    // Now, delete the product itself
    await Product.findOneAndDelete({ ...scope.match, _id: id });
    
    return NextResponse.json({
      message: 'Product and associated movements deleted successfully',
      deleted: true
    });

  } catch {
    console.error('Error in DELETE /api/products/[id]');
    return NextResponse.json(
      { message: 'Error deleting product' },
      { status: 500 }
    );
  }
}
