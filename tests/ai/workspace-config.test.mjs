import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createPublicKey } from 'node:crypto';
import { appendFileSync, cpSync, mkdtempDisposableSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

test('two-terminal startup loads matching keys and mounts only enabled workspace routes', () => {
  const root = mkdtempDisposableSync(resolve(tmpdir(), 'inventrix-configuration-'));
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(path|systemroot|windir|temp|tmp|userprofile|home|localappdata|appdata|comspec|pathext)$/i.test(key)));
  const options = { cwd: root.path, env, windowsHide: true, encoding: 'utf8', timeout: 60000 };
  try {
    cpSync('scripts/ai-keys.mjs', resolve(root.path, 'scripts/ai-keys.mjs'));
    cpSync('ai-backend/app', resolve(root.path, 'app'), {
      recursive: true, filter: file => !file.includes('__pycache__') && !file.includes('.env')
    });
    const generate = () => spawnSync(process.execPath, ['scripts/ai-keys.mjs'], options);
    const first = generate();
    assert.equal(first.status, 0);
    assert.ok(!first.stdout.includes('PRIVATE KEY'));
    assert.notEqual(generate().status, 0);
    const keys = file => readFileSync(resolve(root.path, '.inventrix-keys', file), 'utf8');
    const privatePem = parseEnv(keys('web.env')).INVENTRIX_AI_PRIVATE_KEY.replaceAll('\\n', '\n');
    const publicPem = parseEnv(keys('worker.env')).INVENTRIX_AI_PUBLIC_KEY.replaceAll('\\n', '\n');
    assert.ok(createPublicKey(privatePem).equals(createPublicKey(publicPem)));
    const python = resolve('ai-backend/.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
    const check = enabled => {
      const result = spawnSync(python, ['-c', [
        'from app.main import app',
        'paths = app.openapi()["paths"]',
        'assert ("/v1/assistant" in paths) == ' + (enabled ? 'True' : 'False'),
        'assert ("/v1/plan" in paths) == ("/v1/assistant" in paths)',
        'assert "/v1/chat" not in paths',
        'assert app.state.access_verifier is not None'
      ].join('\n')], options);
      assert.equal(result.status, 0, 'Isolated worker startup failed');
    };
    const config = resolve(root.path, '.env');
    appendFileSync(config, keys('worker.env'));
    check(false);
    const hosted = spawnSync(python, ['-c', 'from app.main import app'], {
      ...options, env: { ...options.env, RENDER: 'true', INVENTRIX_AI_ENVIRONMENT: 'development' }
    });
    assert.notEqual(hosted.status, 0);
    assert.match(hosted.stderr.toString(), /Production environment required/);
    appendFileSync(config, 'INVENTRIX_AI_DATA_APPROVED=true\nINVENTRIX_AI_ENABLED=true\n' +
      'MONGODB_READONLY_URI=mongodb://127.0.0.1:1/fixture\nGEMINI_API_KEY=dummy\n');
    check(true);
  } finally {
    root.remove();
  }
});
