import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempDisposableSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import mongoose from 'mongoose';

// No URI parameter, dotenv, external server or database reset. Only initialize
// the child whose PID and randomly generated replica set name we just checked.
export async function startReplica() {
  const socket = createServer();
  await new Promise((resolve, reject) => socket.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));
  const set = 'inventrix_' + randomUUID().replaceAll('-', '');
  const host = '127.0.0.1:' + port;
  const uri = 'mongodb://' + host + '/inventrix_fixture?directConnection=true';
  const dir = mkdtempDisposableSync(join(tmpdir(), 'inventrix-fixture-'));
  const child = spawn(process.env.INVENTRIX_MONGOD || 'mongod', [
    '--bind_ip', '127.0.0.1', '--port', String(port), '--dbpath', dir.path,
    '--replSet', set, '--oplogSize', '64', '--wiredTigerCacheSizeGB', '0.25',
    '--logpath', join(dir.path, 'mongo.log')
  ], { windowsHide: true, stdio: 'ignore' });
  let failure;
  child.once('error', error => { failure = error; });
  const closed = new Promise(resolve => child.once('close', resolve));
  const client = new mongoose.mongo.MongoClient(uri, { serverSelectionTimeoutMS: 12000 });
  const admin = client.db('admin');
  let owned = false;
  async function stop() {
    await mongoose.disconnect();
    if (owned && child.exitCode == null) {
      await admin.command({ shutdown: 1, force: true, timeoutSecs: 1 }, { timeoutMS: 4000 }).catch(() => {});
    }
    await client.close();
    if (child.exitCode == null && child.pid) child.kill();
    await closed;
    dir.remove();
  }
  try {
    await Promise.race([
      client.connect(),
      closed.then(() => { throw failure || new Error('Temporary mongod exited before startup'); })
    ]);
    const { pid } = await admin.command({ serverStatus: 1 });
    const { parsed } = await admin.command({ getCmdLineOpts: 1 });
    if (pid !== child.pid || parsed.replication?.replSet !== set || child.exitCode != null) {
      throw new Error('Unexpected server identity. Refusing to initialize.');
    }
    owned = true;
    await admin.command({ replSetInitiate: { _id: set, members: [{ _id: 0, host }] } });
    const deadline = Date.now() + 20000;
    while (!(await admin.command({ hello: 1 })).isWritablePrimary) {
      if (Date.now() > deadline) throw new Error('Replica did not elect a primary');
      await sleep(100);
    }
    await mongoose.connect(uri + '&replicaSet=' + set, {
      autoIndex: false, autoCreate: false, monitorCommands: true, serverSelectionTimeoutMS: 5000
    });
    return stop;
  } catch (error) {
    await stop();
    throw error;
  }
}
