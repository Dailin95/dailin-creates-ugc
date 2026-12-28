// Construye «Mi Centro», la edición que se vende: el mismo código, sin nada de Dailin, con su propia base (carpeta `venta/`).
// Sale en dist/mi-centro/app/, junto a la página de venta (public/mi-centro/).
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
// @ts-expect-error módulo sin tipos
import { FUERA, PROHIBIDO, TEXTOS } from '../../venta/textos.mjs';

const here = import.meta.dirname;
const base = `${process.env.VITE_BASE_PATH || '/'}mi-centro/app/`;
const out = resolve(here, process.env.VENTA_OUT || 'dist/mi-centro/app');
const build = process.env.GITHUB_SHA?.slice(0, 12) || String(Date.now());
// Dirección y llave pública de la base de las compradoras. Son públicas por diseño: la seguridad está en RLS y en la cuenta.
const env = {
  VITE_SUPABASE_URL: process.env.VENTA_SUPABASE_URL || 'https://ctlplfezniqkjnveoigc.supabase.co',
  VITE_SUPABASE_ANON_KEY: process.env.VENTA_SUPABASE_KEY || 'sb_publishable_IcDOO7CGS4xOOa97_TrW3g_R2Qhj-JG',
  VITE_VENTA_URL: process.env.VENTA_URL || 'https://bapjfqrgwfullujfebis.supabase.co/functions/v1/venta'
};

const map = TEXTOS as [string, string, string][];
const used = new Set<number>();
const swap = (file: string, code: string) => map.reduce((s, [f, a, b], i) => {
  if (f !== file || !s.includes(a)) return s;
  used.add(i);
  return s.replaceAll(a, b);
}, code);
const edicion = (): Plugin => ({
  name: 'edicion',
  enforce: 'pre',
  resolveId(id, from) {
    // Los videos se guardan en el dispositivo de cada compradora, no en un Drive.
    return from && /^(\.{1,2}\/)+(lib\/)?drive$/.test(id) ? resolve(here, 'src/lib/drive.local.ts') : null;
  },
  transform(code, id) {
    const f = id.split('?')[0];
    const root = resolve(here, '../..');
    if (f.includes('node_modules') || !f.startsWith(root)) return null;
    const next = swap(f.slice(root.length + 1).replaceAll('\\', '/').replace(/^apps\/web\//, ''), code);
    return next === code ? null : { code: next, map: null };
  },
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => swap('index.html', html).replace(/\s*<!-- solo-dailin -->[\s\S]*?<!-- \/solo-dailin -->/g, '')
  },
  closeBundle() {
    const lost = map.filter((_, i) => !used.has(i));
    if (lost.length) throw new Error(`Ya no existen estas frases (venta/textos.mjs):\n${lost.map((x) => `${x[0]}: ${x[1]}`).join('\n')}`);
  }
});
/** Después de copiar `public/`: quita lo de Dailin, pone cada pantalla con su archivo y revisa que no quede nada suyo. */
const limpia = (): Plugin => ({
  name: 'limpia',
  enforce: 'post',
  writeBundle() {
    for (const f of [...FUERA, 'mi-centro']) rmSync(resolve(out, f), { recursive: true, force: true });
    for (const f of readdirSync(resolve(out, 'icons'))) if (!f.startsWith('centro-')) rmSync(resolve(out, 'icons', f));
    cpSync(resolve(out, 'icons/centro-180.png'), resolve(out, 'apple-touch-icon.png'));
    const sw = resolve(out, 'push-sw.js');
    writeFileSync(sw, readFileSync(sw, 'utf8').replaceAll('Dailin Creates', 'Mi Centro').replaceAll('icons/icon-192.png', 'icons/centro-192.png'));
    // GitHub Pages no conoce las pantallas de la app: cada una sin id lleva su index.html. Las demás pasan por el 404 (index.html principal).
    const app = readFileSync(resolve(here, 'src/App.tsx'), 'utf8');
    const paths = [...app.matchAll(/<Route path="([\w/-]+)"/g)].map((m) => (m[1].startsWith('/') ? m[1].slice(1) : `centro/${m[1]}`));
    for (const p of new Set(['v', 'centro', 'legal', ...paths.filter((x) => x && !/^(media-kit|links)$/.test(x))])) {
      const to = resolve(out, p, 'index.html');
      mkdirSync(dirname(to), { recursive: true });
      cpSync(resolve(out, 'index.html'), to);
    }
    const bad: string[] = [];
    for (const f of readdirSync(out, { recursive: true, withFileTypes: true })) {
      if (!f.isFile() || !/\.(js|html|css|json|webmanifest)$/.test(f.name)) continue;
      const p = resolve(f.parentPath, f.name);
      const hit = readFileSync(p, 'utf8').match(PROHIBIDO as RegExp);
      if (hit) bad.push(`${p.slice(out.length + 1)}: ${[...new Set(hit)].join(', ')}`);
    }
    if (bad.length) throw new Error(`Quedó algo de Dailin en la edición que se vende:\n${bad.join('\n')}`);
  }
});

export default defineConfig({
  base,
  build: { outDir: out, emptyOutDir: true },
  worker: { format: 'es' },
  define: { __BUILD__: JSON.stringify(build), __VENTA__: 'true', ...Object.fromEntries(Object.entries(env).map(([k, v]) => [`import.meta.env.${k}`, JSON.stringify(v)])) },
  plugins: [
    edicion(),
    react(),
    { name: 'version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) }); } },
    limpia(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Mi Centro', short_name: 'Mi Centro', description: 'Tu contenido, tus marcas y tu mes en un solo lugar', lang: 'es',
        start_url: `${base}centro`, scope: base, display: 'standalone', background_color: '#EAF1FA', theme_color: '#1B2B4B',
        icons: [{ src: 'icons/centro-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: 'icons/centro-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icons/centro-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
      },
      workbox: { importScripts: ['push-sw.js'], navigateFallback: `${base}index.html`, globIgnores: ['**/whisper*', '**/ort-*', '**/tesseract*', '**/worker.min*', 'colecciones/**', 'estante/**', 'fondos/**', 'planner/**', 'tarjetas/**', 'mi-centro/**', 'centro/**', 'v/**', 'legal/**'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 }
    })
  ]
});
