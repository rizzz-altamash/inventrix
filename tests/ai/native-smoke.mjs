// One local replica, ephemeral keys and no provider requests.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import mongoose from 'mongoose';
import { startReplica } from '../database/replica.mjs';

const stop = await startReplica();
try {
  const { port, client } = mongoose.connection;
  const replica = client.options.replicaSet;
  assert.match(replica, /^inventrix_[a-f0-9]{32}$/);
  const uri = name => `mongodb://127.0.0.1:${port}/${name}?directConnection=true&replicaSet=${replica}`;
  const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  for (const enabled of [false, true]) {
    const socket = createServer().listen(0, '127.0.0.1');
    await once(socket, 'listening');
    const target = String(socket.address().port);
    await new Promise(resolve => socket.close(resolve));
    const base = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
      /^(path|systemroot|windir|temp|tmp|userprofile|home|localappdata|appdata|comspec|pathext)$/i.test(key)));
    const env = {
      ...base, RENDER: 'true', PORT: target, INVENTRIX_AI_ENVIRONMENT: 'production',
      INVENTRIX_AI_ENABLED: String(enabled), INVENTRIX_AI_DATA_APPROVED: 'true',
      INVENTRIX_AI_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'pem' }),
      MONGODB_READONLY_URI: uri('fixture'), INVENTRIX_AI_STATE_URI: uri('state_fixture'),
      GEMINI_API_KEY: 'local-fixture', PYTHONDONTWRITEBYTECODE: '1'
    };
    const start = Date.now();
    const worker = spawn(process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python',
      ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', env.PORT, '--workers', '1',
        '--no-access-log', '--no-proxy-headers'], { cwd: 'ai-backend', windowsHide: true, env, stdio: 'ignore' });
    const closed = once(worker, 'close');
    const request = (path, method = 'GET') => fetch('http://127.0.0.1:' + target + path,
      { method, signal: AbortSignal.timeout(4000) });
    try {
      while (worker.exitCode === null && Date.now() - start < 90000) {
        if (await request('/health').then(r => r.ok, () => false)) break;
        await sleep(200);
      }
      assert.equal((await request('/health')).status, 200);
      assert.equal((await request('/ready')).status, enabled ? 200 : 424);
      assert.equal((await request('/docs')).status, 404);
      assert.equal((await request('/v1/plan', 'POST')).status, enabled ? 401 : 404);
      if (enabled) {
        const indexes = await client.db('state_fixture').collection('ai_security').indexes();
        assert.ok(indexes.some(i => i.key.expires === 1 && i.expireAfterSeconds === 0));
      }
      console.log({ enabled, elapsedMs: Date.now() - start });
    } finally {
      worker.kill();
      await closed;
    }
  }
} finally {
  await stop();
}
