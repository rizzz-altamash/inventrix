import { validFields, validId } from '@/lib/inventoryScope';
import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Category from '../../../../models/Category';
import { saveCategory, deleteCategory } from '@/lib/categoryRelations';

export async function PUT(request, { params }) {
  try {
    const { scope, denied } = await authorize('manage_categories', request);
    if (denied) return denied;

    const { id } = await params;
    const body = await request.json();

    if (!validId(id) || !await Category.exists({ ...scope.match, _id: id })) {
      return NextResponse.json({ message: 'Category not found' }, { status: 404 });
    }
    if (!validFields(body) || typeof body.name !== 'string') {
      return NextResponse.json({ message: 'Invalid category' }, { status: 400 });
    }
    if (body.parentCategory != null && !await scope.hasCategory(body.parentCategory)) {
      return NextResponse.json({ message: 'Parent category not found' }, { status: 404 });
    }
    const existingCategory = await Category.findOne({
      ...scope.match, name: body.name.trim(), _id: { $ne: id }
    }).collation({ locale: 'en', strength: 2 });
    if (existingCategory) {
      return NextResponse.json(
        { message: 'Category with this name already exists' },
        { status: 400 }
      );
    }

    const updatedCategory = await saveCategory(scope, body, id);

    if (!updatedCategory) {
      return NextResponse.json({ message: 'Category not found' }, { status: 404 });
    }

    return NextResponse.json(updatedCategory);
  } catch (error) {
    if (error.message === 'Circular category' || error.message === 'Category no longer available')
      return NextResponse.json({ message: 'Invalid category hierarchy.' }, { status: 409 });
    console.error('Error updating category');
    return NextResponse.json(
      { message: 'Error updating category' },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const { scope, denied } = await authorize('manage_categories', request);
    if (denied) return denied;

    const { id } = await params;

    if (!validId(id) || !await Category.exists({ ...scope.match, _id: id })) {
      return NextResponse.json({ message: 'Category not found' }, { status: 404 });
    }
    const { removed, error } = await deleteCategory(scope, id);
    if (error) return NextResponse.json({ message: error }, { status: 400 });
    if (!removed) {
      return NextResponse.json({ message: 'Category not found' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Category deleted successfully' });
  } catch {
    console.error('Error deleting category');
    return NextResponse.json(
      { message: 'Error deleting category' },
      { status: 500 }
    );
  }
}