import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Product from '../../../models/Product';
import Category from '../../../models/Category';
import InventoryMovement from '../../../models/InventoryMovement';

export async function GET(request) {
  try {
    const exporting = request?.url && new URL(request.url).searchParams.get('export') === '1';
    const { scope, denied, admin } = await authorize(exporting ? 'export_data' : 'view_inventory', request);
    if (denied) return denied;

    // Get basic stats
    const totalProducts = await Product.countDocuments({ ...scope.match, status: 'active' });
    
    const lowStockProducts = await Product.countDocuments({
      ...scope.match, status: 'active',
      $expr: { $lte: ['$currentStock', '$minimumStock'] }
    });

    const outOfStockProducts = await Product.countDocuments({
      ...scope.match, status: 'active',
      currentStock: 0
    });

    // Sum integer minor units and reject fractional-cent legacy data.
    const cents = { $round: [{ $multiply: ['$price', 100] }, 0] };
    const line = { $multiply: ['$currentStock', cents] };
    const invalid = { $ne: ['$price', { $divide: [cents, 100] }] };
    // Calculate total inventory value
    const totalValueResult = await Product.aggregate([
      { $match: { ...scope.match, status: 'active' } },
      {
        $group: {
          _id: null,
          totalValue: { $sum: line },
          invalid: { $max: invalid }
        }
      }
    ]);

    const total = totalValueResult[0];
    const totalValue = total?.invalid || !Number.isSafeInteger(total?.totalValue ?? 0)
      ? null : (total?.totalValue ?? 0) / 100;

    // Get recent movements (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentMovements = await InventoryMovement.countDocuments({
      ...scope.match, timestamp: { $gte: sevenDaysAgo }
    });

    // Get recent activity
    const recentActivity = await InventoryMovement.find(scope.match)
      .select(admin ? '' : '-cost')
      .populate(scope.reference('productId', 'name sku'))
      .populate(await scope.userReference('userId'))
      .sort({ timestamp: -1 })
      .limit(10);

    // Get low stock alerts
    const lowStockItems = await Product.find({
      ...scope.match, status: 'active',
      $expr: { $lte: ['$currentStock', '$minimumStock'] }
    })
    .select(admin ? '' : '-costPrice')
    .populate(scope.reference('category', 'name'))
    .sort({ currentStock: 1 })
    .limit(10);

    // Get top products by value
    const topProducts = await Product.aggregate([
      { $match: { ...scope.match, status: 'active' } },
      {
        $addFields: {
          totalValue: { $cond: [invalid, null, { $divide: [line, 100] }] }
        }
      },
      { $sort: { totalValue: -1 } },
      { $limit: 5 },
      { $project: { stockAlert: 0 } },
      ...(admin ? [] : [{ $project: { costPrice: 0 } }]),
      {
        $lookup: {
          from: 'categories',
          localField: 'category',
          foreignField: '_id',
          pipeline: [{ $match: scope.match }],
          as: 'categoryInfo'
        }
      }
    ]);

    // Category distribution
    const categoryDistribution = await Product.aggregate([
      { $match: { ...scope.match, status: 'active' } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          totalValue: { $sum: line }, invalid: { $max: invalid }
        }
      },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          pipeline: [{ $match: scope.match }],
          as: 'categoryInfo'
        }
      },
      {
        $project: {
          name: { $arrayElemAt: ['$categoryInfo.name', 0] },
          color: { $arrayElemAt: ['$categoryInfo.color', 0] },
          count: 1,
          totalValue: { $cond: ['$invalid', null, { $divide: ['$totalValue', 100] }] }
        }
      }
    ]);

    return NextResponse.json({
      stats: {
        currency: scope.currency,
        totalProducts,
        totalValue,
        lowStockItems: lowStockProducts,
        outOfStock: outOfStockProducts,
        recentMovements
      },
      recentActivity,
      lowStockItems,
      topProducts,
      categoryDistribution,
      alerts: [
        {
          type: 'critical',
          title: 'Out of Stock',
          message: `${outOfStockProducts} of the low-stock products are out of stock`,
          count: outOfStockProducts,
          color: 'red'
        },
        {
          type: 'warning',
          title: 'Low Stock',
          message: `${lowStockProducts} products at or below minimum, including zero`,
          count: lowStockProducts,
          color: 'yellow'
        },
        {
          type: 'info',
          title: 'Recent Activity',
          message: `${recentMovements} inventory movements in the last 7 days`,
          count: recentMovements,
          color: 'blue'
        }
      ]
    });
  } catch {
    console.error('Error fetching dashboard data');
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}