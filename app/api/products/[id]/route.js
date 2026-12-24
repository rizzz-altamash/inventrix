import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Product from '../../../../models/Product';
import InventoryMovement from '../../../../models/InventoryMovement';

// GET single product
export async function GET(request, { params }) {
  try {
    const { denied, admin } = await authorize('view_inventory');
    if (denied) return denied;

    const product = await Product.findById((await params).id)
      .select(admin ? '' : '-costPrice')
      .populate('category', 'name color')
      .populate('createdBy', 'name')
      .populate('updatedBy', 'name');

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
    const { denied, user, admin } = await authorize('manage_inventory');
    if (denied) return denied;

    const { id } = await params;
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        Object.keys(body).some(key => key.startsWith('$') || key.includes('.'))) {
      return NextResponse.json({ message: 'Invalid product update' }, { status: 400 });
    }
    if (!admin && Object.hasOwn(body, 'costPrice')) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    // Check if SKU already exists (excluding current product)
    if (body.sku) {
      const existingProduct = await Product.findOne({ 
        sku: body.sku, 
        _id: { $ne: id }
      });
      if (existingProduct) {
        return NextResponse.json(
          { message: 'Product with this SKU already exists' },
          { status: 400 }
        );
      }
    }

    const product = await Product.findByIdAndUpdate(
      id,
      {
        ...body,
        updatedBy: user.id,
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    ).select(admin ? '' : '-costPrice').populate('category', 'name color');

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
    const { denied } = await authorize('manage_inventory');
    if (denied) return denied;

    // Check if product exists
    const product = await Product.findById(id);
    if (!product) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }

    // Also delete associated inventory movements
    await InventoryMovement.deleteMany({ productId: id });
    
    // Now, delete the product itself
    await Product.findByIdAndDelete(id);
    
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
