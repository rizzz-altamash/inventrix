import { saveCategory } from '@/lib/categoryRelations';
import { validFields } from '@/lib/inventoryScope';
import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Category from '../../../models/Category';
import Product from '../../../models/Product';

export async function GET(request) {
  try {
    const { scope, denied } = await authorize('view_inventory', request);
    if (denied) return denied;

    const categories = await Category.find(scope.match)
      .sort({ sortOrder: 1, name: 1 });

    const totals = await Product.aggregate([
      { $match: { ...scope.match, status: 'active' } },
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ]);
    const counts = new Map(totals.map(row => [String(row._id), row.count]));
    return NextResponse.json(categories.map(category => ({
      ...category.toObject(), productCount: counts.get(String(category._id)) ?? 0
    })));
  } catch {
    console.error('Error fetching categories');
    return NextResponse.json(
      { message: 'Error fetching categories' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { scope, denied } = await authorize('manage_categories', request);
    if (denied) return denied;

    const body = await request.json();

    if (!validFields(body) || typeof body.name !== 'string') {
      return NextResponse.json({ message: 'Invalid category' }, { status: 400 });
    }
    if (body.parentCategory != null && !await scope.hasCategory(body.parentCategory)) {
      return NextResponse.json({ message: 'Parent category not found' }, { status: 404 });
    }
    const existingCategory = await Category.findOne({
      ...scope.match, name: body.name.trim()
    }).collation({ locale: 'en', strength: 2 });
    if (existingCategory) {
      return NextResponse.json(
        { message: 'Category with this name already exists' },
        { status: 400 }
      );
    }

    const category = await saveCategory(scope, body);

    return NextResponse.json(category, { status: 201 });
  } catch {
    console.error('Error creating category');
    return NextResponse.json(
      { message: 'Error creating category' },
      { status: 400 }
    );
  }
}