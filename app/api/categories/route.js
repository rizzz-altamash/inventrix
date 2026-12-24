import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Category from '../../../models/Category';
import Product from '../../../models/Product';

export async function GET(request) {
  try {
    const { denied } = await authorize('view_inventory');
    if (denied) return denied;

    const categories = await Category.find()
      .sort({ sortOrder: 1, name: 1 });

    // Get product counts for each category
    const categoriesWithCounts = await Promise.all(
      categories.map(async (category) => {
        const productCount = await Product.countDocuments({
          category: category._id,
          status: 'active'
        });
        return {
          ...category.toObject(),
          productCount
        };
      })
    );

    return NextResponse.json(categoriesWithCounts);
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
    const { denied } = await authorize('manage_categories');
    if (denied) return denied;

    const body = await request.json();

    // Check if category name already exists
    const existingCategory = await Category.findOne({ 
      name: { $regex: new RegExp(`^${body.name}$`, 'i') }
    });
    
    if (existingCategory) {
      return NextResponse.json(
        { message: 'Category with this name already exists' },
        { status: 400 }
      );
    }

    const category = new Category(body);
    await category.save();

    return NextResponse.json(category, { status: 201 });
  } catch {
    console.error('Error creating category');
    return NextResponse.json(
      { message: 'Error creating category' },
      { status: 400 }
    );
  }
}