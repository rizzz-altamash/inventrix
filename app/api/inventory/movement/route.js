import { validFields, validId } from '@/lib/inventoryScope';
import { NextResponse } from 'next/server';
import { authorize } from '@/lib/authorization';
import Product from '../../../../models/Product';
import InventoryMovement from '../../../../models/InventoryMovement';
import checkStockLevels from '../../../../lib/stockAlerter';

export async function POST(request) {
  try {
    const { scope, denied, user, admin } = await authorize('manage_inventory');
    if (denied) return denied;

    if (!scope.legacy && request.headers?.get('X-Legacy-Queue') === '1') {
      return NextResponse.json({ message: 'Legacy sync paused' }, { status: 409 });
    }

    const body = await request.json();
    if (!validFields(body) || !validId(body.productId)) {
      return NextResponse.json({ message: 'Invalid movement' }, { status: 400 });
    }
    const { productId, type, quantity, reason, reference, notes, location } = body;

    // Validate input
    if (!productId || !type || !quantity) {
      return NextResponse.json(
        { message: 'Product ID, type, and quantity are required' },
        { status: 400 }
      );
    }

    const product = await Product.findOne({ ...scope.match, _id: productId });
    if (!product) {
      return NextResponse.json({ message: 'Product not found' }, { status: 404 });
    }

    const previousStock = product.currentStock;
    let newStock;

    // Calculate new stock based on movement type
    switch (type) {
      case 'in':
        newStock = previousStock + parseInt(quantity);
        break;
      case 'out':
        newStock = Math.max(0, previousStock - parseInt(quantity));
        if (previousStock < parseInt(quantity)) {
          return NextResponse.json(
            { message: 'Insufficient stock for this operation' },
            { status: 400 }
          );
        }
        break;
      case 'adjustment':
        newStock = parseInt(quantity);
        break;
      case 'transfer':
        newStock = Math.max(0, previousStock - parseInt(quantity));
        break;
      default:
        return NextResponse.json(
          { message: 'Invalid movement type' },
          { status: 400 }
        );
    }

    // Create movement record
    const movement = scope.create(InventoryMovement, {
      productId,
      type,
      quantity: parseInt(quantity),
      previousStock,
      newStock,
      reason,
      reference,
      notes,
      location,
      userId: user.id
    });

    await movement.save();

    // Prepare update object for product
    const updateData = {
      currentStock: newStock,
      updatedBy: user.id,
      updatedAt: new Date()
    };

    // Add specific updates based on movement type
    if (type === 'in') {
      updateData.lastRestocked = new Date();
    } else if (type === 'out') {
      // Update totalSold and lastSold for outbound movements (sales)
      updateData.totalSold = (product.totalSold || 0) + parseInt(quantity);
      updateData.lastSold = new Date();
    }

    // Update product with all the changes
    await Product.findOneAndUpdate({ ...scope.match, _id: productId }, updateData);

    // Populate the movement for response
    await movement.populate([
      scope.reference('productId', 'name sku'),
      await scope.userReference('userId')
    ]);

    // Check stock levels and send alerts if necessary
    try {
      await checkStockLevels(scope);
    } catch {
      // A notification failure must not prompt a retry of an applied movement.
      console.error('Stock alert processing failed');
    }
    const result = movement.toObject();
    if (!admin) delete result.cost;

    return NextResponse.json({
      message: 'Stock updated successfully',
      movement: result,
      newStock,
      totalSold: updateData.totalSold // Include totalSold in response
    });
  } catch {
    console.error('Error in POST /api/inventory/movement');
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { scope, denied, admin } = await authorize('view_inventory');
    if (denied) return denied;

    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');
    const limit = parseInt(searchParams.get('limit')) || 50;
    const page = parseInt(searchParams.get('page')) || 1;

    const query = { ...scope.match };
    if (productId) {
      if (!validId(productId) || !await Product.exists({ ...scope.match, _id: productId })) {
        return NextResponse.json({ message: 'Product not found' }, { status: 404 });
      }
      query.productId = productId;
    }

    const skip = (page - 1) * limit;

    const movements = await InventoryMovement.find(query)
      .select(admin ? '' : '-cost')
      .populate(scope.reference('productId', 'name sku'))
      .populate(await scope.userReference('userId'))
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit);

    const total = await InventoryMovement.countDocuments(query);

    return NextResponse.json({
      movements,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch {
    console.error('Error fetching movements');
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}