import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { checkedMongoUri } from '../lib/mongoPolicy.js';

export class DemoError extends Error {}

export function runCLI(moduleUrl, action) {
  if (!process.argv[1] || pathToFileURL(process.argv[1]).href !== moduleUrl) return;
  void run(action);
}

async function run(action) {
  try {
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length && args[0] !== '--apply'))
      throw new DemoError('Expected no flags for preview or --apply to make changes.');
    const uri = process.env.MONGODB_URI;
    const name = uri?.split('?')[0].match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([a-zA-Z0-9_-]+)$/)?.[1];
    if (!name || /^(admin|config|local|test)$/i.test(name))
      throw new DemoError('MONGODB_URI must select an explicit application database.');
    await mongoose.connect(checkedMongoUri(uri), { autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 10000 });
    const { db } = mongoose.connection;
    if (db.databaseName !== name) throw new DemoError('Unexpected database.');
    console.log('Database', name, args.length ? 'apply' : 'preview');
    await action(db, args.length === 1);
  } catch (error) {
    console.error(error instanceof DemoError ? error.message :
      'Stopped. Check database access, transaction support, indexes and existing records.');
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
