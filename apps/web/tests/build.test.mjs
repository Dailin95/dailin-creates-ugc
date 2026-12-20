import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
execFileSync('node', ['scripts/build.mjs'], { cwd: root, env: { ...process.env, VITE_BASE_PATH: '/dailin-creates-ugc/' } });
const dist = (f) => readFileSync(join(root, 'dist', f), 'utf8');

test('base path y fallback SPA', () => {
  assert.match(dist('index.html'), /<base href="\/dailin-creates-ugc\/">/);
  assert.equal(dist('404.html'), dist('index.html'));
  assert.equal(JSON.parse(dist('manifest.webmanifest')).scope, '/dailin-creates-ugc/');
});

test('service worker precachea archivos que existen', () => {
  const sw = dist('sw.js');
  assert.ok(!sw.includes('__VERSION__') && !sw.includes('__PRECACHE__'));
  const list = JSON.parse(/const PRECACHE = (\[.*\]);/.exec(sw)[1]);
  for (const f of list.filter((x) => x !== './')) assert.ok(existsSync(join(root, 'dist', f)), f);
});

test('no hay secretos en el cliente', () => {
  const cfg = dist('config.js');
  assert.ok(!/service_role/i.test(cfg));
  const payload = JSON.parse(Buffer.from(/eyJ[\w-]+\.([\w-]+)\./.exec(cfg)[1], 'base64url').toString());
  assert.equal(payload.role, 'anon');
});
