// Build sin dependencias: copia src/ y public/ a dist/, sustituye base path y versión del caché.
import { cp, mkdir, readFile, writeFile, rm, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const base = (process.env.VITE_BASE_PATH || './').replace(/\/?$/, '/');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(join(root, 'src'), dist, { recursive: true });
await cp(join(root, 'public'), dist, { recursive: true });

async function walk(dir) {
  const out = [];
  for (const n of await readdir(dir)) {
    const p = join(dir, n);
    (await stat(p)).isDirectory() ? out.push(...(await walk(p))) : out.push(p);
  }
  return out;
}

// Versión de caché = hash del contenido (cada deploy invalida el caché viejo).
const files = (await walk(dist)).filter((f) => !f.endsWith('sw.js')).sort();
const h = createHash('sha256');
for (const f of files) h.update(await readFile(f));
const version = h.digest('hex').slice(0, 10);

const precache = files
  .map((f) => f.slice(dist.length + 1).replaceAll('\\', '/'))
  .filter((f) => !f.endsWith('.map'));

const swPath = join(dist, 'sw.js');
let sw = await readFile(swPath, 'utf8');
sw = sw.replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(['./', ...precache]));
await writeFile(swPath, sw);

for (const f of ['index.html', 'manifest.webmanifest']) {
  const p = join(dist, f);
  let s = await readFile(p, 'utf8');
  s = s.replaceAll('__BASE__', base);
  await writeFile(p, s);
}
await writeFile(join(dist, '404.html'), await readFile(join(dist, 'index.html')));
console.log(`build ok · ${precache.length} archivos · versión ${version} · base ${base}`);
