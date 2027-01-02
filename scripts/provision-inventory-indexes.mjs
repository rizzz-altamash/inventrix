import { runCLI } from './demo-db.mjs';
import { reviewInventoryIndexes, specs } from './inventory-index-review.mjs';

// Only missing indexes can be created. Never drop a conflicting definition or
// repair a record. A second run verifies any progress after an interrupted build.
export async function provisionInventoryIndexes(db, apply = false) {
  const report = await reviewInventoryIndexes(db);
  const blocked = Object.values(report).some(row =>
    row.globalUnique.length || row.conflictingDefinitions.length || row.legacyRows ||
    row.invalidOwnership || row.invalidKeys || row.scopedDuplicates);
  const missing = specs.filter(([name]) => !report[name].scopedUnique);
  if (blocked || apply !== true || !missing.length) return { report, blocked, ready: !blocked && !missing.length };

  for (const [name, field, collation] of missing) {
    await db.collection(name).createIndex({ organizationId: 1, [field]: 1 }, { unique: true, collation });
  }
  return provisionInventoryIndexes(db);
}

runCLI(import.meta.url, async (db, apply) => {
  const { report, blocked, ready } = await provisionInventoryIndexes(db, apply);
  for (const [name, row] of Object.entries(report)) {
    console.log(name, { ...row, globalUnique: row.globalUnique.length,
      conflictingDefinitions: row.conflictingDefinitions.length });
  }
  console.log(blocked ? 'Blocked. Review data and existing indexes.' :
    ready ? 'Scoped unique indexes verified.' : 'Scoped unique indexes missing.');
  if (!ready) process.exitCode = 1;
});
