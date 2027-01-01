// Explicit file contract for both current and legacy encrypted snapshots.
function fields(record, names) {
  return Object.fromEntries(names.split(' ').filter(key => Object.hasOwn(record, key))
    .map(key => [key, record[key]]));
}

export function inventoryExport(snapshot, user) {
  const admin = user.role === 'admin';
  if (!admin && !user.permissions?.includes('export_data')) throw new Error('Export denied');
  const owner = user.id + ':' + user.organizationId;
  if (snapshot.owner !== owner) throw new Error('Wrong workspace');
  const rows = (records, names) => records.map(record => {
    if (record.organizationId && record.organizationId !== user.organizationId) throw new Error('Wrong organization');
    return fields(record, names);
  });
  const products = rows(snapshot.products, '_id organizationId name description sku barcode category subCategory brand price currentStock stockUncertain minimumStock maximumStock reorderPoint reorderQuantity supplier location dimensions images tags status taxRate isPerishable expiryDate batchNumber serialNumbers valuationSince lastRestocked lastSold totalSold averageMonthlySales createdBy updatedBy createdAt updatedAt' + (admin ? ' costPrice' : ''));
  const movements = rows(snapshot.movements, '_id organizationId productId type quantity previousStock newStock reason reference notes location batchNumber serialNumbers userId approvedBy timestamp' + (admin ? ' cost' : ''));
  return {
    owner, coverage: snapshot.complete ? 'full-at-last-sync' : 'incomplete', ...fields(snapshot, 'complete syncedAt backupAt pending archived'),
    products, movements, exportedAt: new Date().toISOString()
  };
}
