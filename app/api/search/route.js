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
    const query = searchParams.get('q')?.trim();
    const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get('limit'), 10) || 10));
    if (query?.length > 200) return NextResponse.json({ message: 'Search is too long' }, { status: 400 });

    if (!query || query.trim().length < 2) {
      return NextResponse.json({ results: [] });
    }

    const searchRegex = new RegExp(literalSearch(query), 'i');
    const results = [];

    // Search Products
    const exact = new RegExp('^' + literalSearch(query) + '$', 'i');
    const productFilter = { ...scope.match, status: 'active',
      $or: [{ name: searchRegex }, { sku: searchRegex }, { description: searchRegex }] };
    const products = await Product.aggregate([
      { $match: productFilter },
      { $project: { name: 1, sku: 1, description: 1, category: 1, price: 1, currentStock: 1, image: 1,
        skuMatch: { $regexMatch: { input: '$sku', regex: exact } },
        nameMatch: { $regexMatch: { input: '$name', regex: exact } } } },
      { $sort: { skuMatch: -1, nameMatch: -1, _id: 1 } },
      { $limit: limit }
    ]);
    await Product.populate(products, scope.reference('category', 'name color'));

    const exactProducts = new Set(products.filter(p => p.skuMatch || p.nameMatch).map(p => String(p._id)));
    products.forEach(product => {
      results.push({
        id: product._id.toString(),
        type: 'product',
        title: product.name,
        subtitle: `SKU: ${product.sku}`,
        description: (product.description || '').substring(0, 100) + (product.description?.length > 100 ? '...' : ''),
        category: product.category?.name || 'Uncategorized',
        categoryColor: product.category?.color || '#6B7280',
        price: product.price,
        stock: product.currentStock,
        image: product.image || null
      });
    });

    // Search Categories
    const categoryLimit = Math.max(1, Math.floor(limit / 2));
    const categoryFilter = { ...scope.match, name: searchRegex, isActive: true };
    const categories = await Category.aggregate([
      { $match: categoryFilter },
      { $project: { name: 1, description: 1, color: 1, icon: 1,
        exact: { $regexMatch: { input: '$name', regex: exact } } } },
      { $sort: { exact: -1, _id: 1 } },
      { $limit: categoryLimit }
    ]);
    // Only a full candidate window can have additional matches.
    let total = products.length === limit ? await Product.countDocuments(productFilter) : products.length;
    total += categories.length === categoryLimit ? await Category.countDocuments(categoryFilter) : categories.length;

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
      const members = await Membership.find({
        ...scope.match, status: 'approved'
      }).select('userId role department').lean();
      const directory = new Map(members.map(m => [String(m.userId), m]));
      const userLimit = Math.max(1, Math.floor(limit / 4));
      const userFilter = {
        _id: { $in: members.map(m => m.userId) }, organizationAccount: true, emailVerified: true,
        $or: [
          { name: searchRegex },
          { email: searchRegex }
        ],
        isActive: true
      };
      const users = await User.find(userFilter)
      .select('name email')
      .limit(userLimit)
      .lean();
      total += users.length === userLimit ? await User.countDocuments(userFilter) : users.length;

      users.forEach(user => {
        const profile = directory.get(String(user._id));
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
      const aExact = (a.type === 'product' && exactProducts.has(a.id)) || a.title.toLowerCase() === query.toLowerCase();
      const bExact = (b.type === 'product' && exactProducts.has(b.id)) || b.title.toLowerCase() === query.toLowerCase();
      
      if (aExact && !bExact) return -1;
      if (!aExact && bExact) return 1;
      return 0;
    });

    return NextResponse.json({
      query,
      results: results.slice(0, limit),
      total
    });
  } catch {
    console.error('Search API Error');
    return NextResponse.json(
      { message: 'Search failed' },
      { status: 500 }
    );
  }
}
