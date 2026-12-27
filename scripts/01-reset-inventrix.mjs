import { createInterface } from 'node:readline/promises';
import mongoose from 'mongoose';
import { DemoError, runCLI } from './demo-db.mjs';

async function confirm(phrase) {
  if (!process.stdin.isTTY) throw new DemoError('An interactive terminal is required.');
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('All documents in the listed collections will be permanently removed. Back up first.');
    return (await prompt.question('Type "' + phrase + '" to confirm: ')) === phrase;
  } finally { prompt.close(); }
}

export async function resetInventory(db, apply, authorize = confirm) {
  if (db !== mongoose.connection.db || !/^inventrix(?:[_-][a-z0-9-]+)?$/i.test(db.databaseName))
    throw new DemoError('Choose the Inventrix application database.');
  const collections = (await db.listCollections().toArray()).filter(c =>
    !c.name.startsWith('system.') && c.type !== 'view');
  if (collections.some(c => c.type !== 'collection' || c.options?.capped || c.name === 'ai_security'))
    throw new DemoError('Unsupported or security collection present. Review the database.');
  const counts = [];
  for (const { name } of collections) {
    counts.push({ name, documents: await db.collection(name).countDocuments() });
  }
  console.table(counts);
  const total = counts.reduce((n, row) => n + row.documents, 0);
  if (!apply || !total) return;
  if (!counts.some(row => ['users', 'products', 'organizations'].includes(row.name)))
    throw new DemoError('No Inventrix application collections found.');
  if (!await authorize('DELETE ' + db.databaseName + ' ' + total))
    throw new DemoError('Cancelled. No data removed.');
  await mongoose.connection.transaction(async session => {
    for (const { name, documents } of counts) {
      const result = await db.collection(name).deleteMany({}, { session });
      if (result.deletedCount !== documents) throw new DemoError('Data changed. Transaction cancelled.');
    }
  });
  console.log('Removed documents', total, 'Collections and indexes retained.');
}

runCLI(import.meta.url, resetInventory);
