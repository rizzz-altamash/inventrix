import { validFields, literalSearch, validId } from '@/lib/inventoryScope';
import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Product from '../../../models/Product';
import Category from '../../../models/Category';

export async function GET(request) {
  try {
    const { scope, denied, admin } = await authorize('view_inventory', request);
    if (denied) return denied;

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page')) || 1;
    const limit = parseInt(searchParams.get('limit')) || 20;
    const search = searchParams.get('search') || '';
    const category = searchParams.get('category') || '';
    const status = searchParams.get('status') || 'active';

    const skip = (page - 1) * limit;

    // Build query
    const query = { ...scope.match, status };
    
    if (search) {
      query.$or = [
        { name: { $regex: literalSearch(search), $options: 'i' } },
        { sku: { $regex: literalSearch(search), $options: 'i' } },
        { description: { $regex: literalSearch(search), $options: 'i' } }
      ];
    }

    if (category) {
      if (!validId(category)) return NextResponse.json({ message: 'Invalid category' }, { status: 400 });
      query.category = category;
    }

    const products = await Product.find(query)
      .select(admin ? '' : '-costPrice')
      .populate(scope.reference('category', 'name color'))
      .populate(await scope.userReference('createdBy'))
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Product.countDocuments(query);

    return NextResponse.json({
      products,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch {
    console.error('Error fetching products');
    return NextResponse.json(
      { message: 'Error fetching products' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { scope, denied, user, admin } = await authorize('manage_inventory', request);
    if (denied) return denied;

    const body = await request.json();

    if (!validFields(body) || typeof body.sku !== 'string') {
      return NextResponse.json({ message: 'Invalid product' }, { status: 400 });
    }
    if (!await scope.hasCategory(body.category)) {
      return NextResponse.json({ message: 'Category not found' }, { status: 404 });
    }

    // Check if SKU already exists
    const existingProduct = await Product.findOne({ ...scope.match, sku: body.sku.toUpperCase() });
    if (existingProduct) {
      return NextResponse.json(
        { message: 'Product with this SKU already exists' },
        { status: 400 }
      );
    }

    const product = scope.create(Product, {
      ...body,
      createdBy: user.id,
      updatedBy: user.id
    });

    await product.save();
    await product.populate(scope.reference('category', 'name color'));

    const result = product.toObject();
    if (!admin) delete result.costPrice;
    return NextResponse.json(result, { status: 201 });
  } catch {
    console.error('Error creating product');
    return NextResponse.json(
      { message: 'Error creating product' },
      { status: 400 }
    );
  }
}