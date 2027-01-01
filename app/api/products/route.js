import { lockCategory } from '@/lib/categoryRelations';
import { validFields, literalSearch, validId } from '@/lib/inventoryScope';
import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Product from '../../../models/Product';
import '../../../models/Category';
import mongoose from 'mongoose';
import InventoryMovement from '../../../models/InventoryMovement';
import { productCreate } from '@/lib/productRules';
import scheduleStockAlert, { alertChange } from '@/lib/stockAlerter';

export async function GET(request) {
  try {
    const { scope, denied, admin } = await authorize('view_inventory', request);
    if (denied) return denied;

    const { searchParams } = new URL(request.url);
    const positive = (key, fallback) => {
      const values = searchParams.getAll(key);
      if (!values.length) return fallback;
      return values.length === 1 && /^[1-9]\d*$/.test(values[0]) ? Number(values[0]) : NaN;
    };
    const page = positive('page', 1);
    const limit = positive('limit', 20);
    if (!Number.isSafeInteger(page) || !Number.isSafeInteger(limit) ||
        limit > 1000 || (page - 1) * limit > 100000) {
      return NextResponse.json({ message: 'Invalid product page or limit.' }, { status: 400 });
    }
    const search = searchParams.get('search')?.trim() || '';
    if (search.length > 200) return NextResponse.json({ message: 'Search is too long' }, { status: 400 });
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
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Product.countDocuments(query);

    if (status === 'active' && page === 1) scheduleStockAlert(scope);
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

    const parsed = productCreate.safeParse(body);
    if (!parsed.success) return NextResponse.json({ message: 'Invalid product details or stock thresholds.' }, { status: 400 });
    // Check if SKU already exists
    const existingProduct = await Product.findOne({ ...scope.match, sku: parsed.data.sku });
    if (existingProduct) {
      return NextResponse.json(
        { message: 'SKU already reserved. Check active and archived products.' },
        { status: 400 }
      );
    }

    const transition = alertChange('healthy', parsed.data.currentStock, parsed.data.minimumStock, scope.publicDemo);
    const product = await mongoose.connection.transaction(async session => {
      await lockCategory(scope, parsed.data.category, session);
      const item = scope.create(Product, { ...parsed.data, ...transition, valuationSince: new Date(), createdBy: user.id, updatedBy: user.id });
      await item.save({ session });
      await scope.create(InventoryMovement, {
        productId: item._id, type: 'adjustment', reason: 'count_adjustment',
        notes: 'Opening balance', quantity: item.currentStock, previousStock: 0,
        newStock: item.currentStock, userId: user.id
      }).save({ session });
      return item;
    });
    product.$session(null);
    try { await product.populate(scope.reference('category', 'name color')); }
    catch { console.error('Opening balance category unavailable'); }
    if (transition.stockAlert) scheduleStockAlert(scope, product._id);
    const result = product.toObject();
    delete result.stockAlert;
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