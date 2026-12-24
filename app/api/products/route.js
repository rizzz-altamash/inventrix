import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Product from '../../../models/Product';
import Category from '../../../models/Category';

export async function GET(request) {
  try {
    const { denied, admin } = await authorize('view_inventory');
    if (denied) return denied;

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page')) || 1;
    const limit = parseInt(searchParams.get('limit')) || 20;
    const search = searchParams.get('search') || '';
    const category = searchParams.get('category') || '';
    const status = searchParams.get('status') || 'active';

    const skip = (page - 1) * limit;

    // Build query
    let query = { status };
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    if (category) {
      query.category = category;
    }

    const products = await Product.find(query)
      .select(admin ? '' : '-costPrice')
      .populate('category', 'name color')
      .populate('createdBy', 'name')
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
    const { denied, user, admin } = await authorize('manage_inventory');
    if (denied) return denied;

    const body = await request.json();

    // Check if SKU already exists
    const existingProduct = await Product.findOne({ sku: body.sku });
    if (existingProduct) {
      return NextResponse.json(
        { message: 'Product with this SKU already exists' },
        { status: 400 }
      );
    }

    const product = new Product({
      ...body,
      createdBy: user.id,
      updatedBy: user.id
    });

    await product.save();
    await product.populate('category', 'name color');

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