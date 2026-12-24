import { literalSearch } from '@/lib/inventoryScope';
import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Product from '../../../models/Product';
import Category from '../../../models/Category';
import Membership from '../../../models/Membership.js';
import User from '../../../models/User';

export async function GET(request) {
  try {
    const { scope, denied, admin } = await authorize('view_inventory', request);
    if (denied) return denied;

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');
    const limit = parseInt(searchParams.get('limit')) || 10;

    if (!query || query.trim().length < 2) {
      return NextResponse.json({ results: [] });
    }

    const searchRegex = new RegExp(literalSearch(query), 'i');
    const results = [];

    // Search Products
    const products = await Product.find({
      ...scope.match, status: 'active',
      $or: [
        { name: searchRegex },
        { sku: searchRegex },
        { description: searchRegex }
      ]
    })
    .populate(scope.reference('category', 'name color'))
    .limit(limit)
    .lean();

    products.forEach(product => {
      results.push({
        id: product._id.toString(),
        type: 'product',
        title: product.name,
        subtitle: `SKU: ${product.sku}`,
        description: product.description?.substring(0, 100) + (product.description?.length > 100 ? '...' : ''),
        category: product.category?.name || 'Uncategorized',
        categoryColor: product.category?.color || '#6B7280',
        price: product.price,
        stock: product.currentStock,
        image: product.image || null
      });
    });

    // Search Categories
    const categories = await Category.find({
      ...scope.match, name: searchRegex,
      isActive: true
    })
    .limit(Math.max(1, Math.floor(limit / 2)))
    .lean();

    categories.forEach(category => {
      results.push({
        id: category._id.toString(),
        type: 'category',
        title: category.name,
        subtitle: 'Category',
        description: category.description || 'Product category',
        color: category.color || '#6B7280',
        icon: category.icon || '📦'
      });
    });

    // Search Users (Admin only)
    if (admin) {
      const members = scope.legacy ? null : await Membership.find({
        ...scope.match, status: 'approved'
      }).select('userId role department').lean();
      const directory = members && new Map(members.map(m => [String(m.userId), m]));
      const users = await User.find({
        ...(directory
          ? { _id: { $in: members.map(m => m.userId) }, organizationAccount: true, emailVerified: true }
          : { organizationAccount: { $ne: true } }),
        $or: [
          { name: searchRegex },
          { email: searchRegex }
        ],
        isActive: true
      })
      .select('name email role department')
      .limit(Math.max(1, Math.floor(limit / 4)))
      .lean();

      users.forEach(user => {
        const profile = directory ? directory.get(String(user._id)) : user;
        if (!profile) return;
        results.push({
          id: user._id.toString(),
          type: 'user',
          title: user.name,
          subtitle: user.email,
          description: `${profile.role} - ${profile.department || 'N/A'}`,
          role: profile.role
        });
      });
    }

    // Sort results by relevance (exact matches first)
    results.sort((a, b) => {
      const aExact = a.title.toLowerCase().includes(query.toLowerCase());
      const bExact = b.title.toLowerCase().includes(query.toLowerCase());
      
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;
      return 0;
    });

    return NextResponse.json({
      query,
      results: results.slice(0, limit),
      total: results.length
    });
  } catch {
    console.error('Search API Error');
    return NextResponse.json(
      { message: 'Search failed' },
      { status: 500 }
    );
  }
}
