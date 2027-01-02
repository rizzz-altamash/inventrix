// Read-only. The caller supplies an already authorized database. Never load
// environment variables, connect implicitly or emit business keys or record IDs.
export const specs = [
  ['products', 'sku', { locale: 'simple' }],
  ['categories', 'name', { locale: 'en', strength: 2 }]
];

function exactKey(index, fields) {
  return JSON.stringify(index.key) === JSON.stringify(Object.fromEntries(fields.map(field => [field, 1])));
}

function matchesUnique(index, field, collation) {
  if (!exactKey(index, ['organizationId', field]) || !index.unique ||
      index.sparse || index.partialFilterExpression || index.hidden) return false;
  const actual = index.collation ?? { locale: 'simple' };
  return actual.locale === collation.locale && actual.strength === collation.strength &&
    !actual.caseLevel && !actual.numericOrdering && (!actual.alternate || actual.alternate === 'non-ignorable');
}

async function duplicateGroups(collection, key, collation) {
  const [result] = await collection.aggregate([
    { $group: { _id: key, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
    { $count: 'groups' }
  ], { collation, maxTimeMS: 30000 }).toArray();
  return result?.groups ?? 0;
}

export async function reviewInventoryIndexes(db) {
  const report = {};
  for (const [name, field, collation] of specs) {
    const collection = db.collection(name);
    const indexes = await collection.listIndexes().toArray().catch(error => {
      if (error.code === 26) return []; // NamespaceNotFound on a new database.
      throw error;
    });
    const global = indexes.filter(i => i.unique && Object.keys(i.key).length === 1 && field in i.key);
    const scoped = indexes.filter(i => exactKey(i, ['organizationId', field]));
    const count = filter => collection.countDocuments(filter, { maxTimeMS: 30000 });
    const validKey = field === 'sku' ? /^[A-Z0-9-]+$/ : /^\S(?:[\s\S]*\S)?$/;
    report[name] = {
      globalUnique: global.map(i => i.name),
      scopedUnique: scoped.some(i => matchesUnique(i, field, collation)),
      conflictingDefinitions: scoped.filter(i => !matchesUnique(i, field, collation)).map(i => i.name),
      legacyRows: await count({ organizationId: { $exists: false } }),
      invalidOwnership: await count({ $expr: {
        $not: [{ $in: [{ $type: '$organizationId' }, ['missing', 'objectId']] }]
      } }),
      invalidKeys: await count({ $or: [
        { $expr: { $ne: [{ $type: '$' + field }, 'string'] } },
        { [field]: { $not: validKey } }
      ] }),
      scopedDuplicates: await duplicateGroups(collection,
        { org: { $ifNull: ['$organizationId', null] }, value: '$' + field }, collation),
      globalDuplicates: await duplicateGroups(collection, '$' + field, collation)
    };
  }
  return report;
}
