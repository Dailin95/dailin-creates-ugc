import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const base = process.env.VITE_BASE_PATH || '/';
// Cada publicación lleva su número: la app lo compara para saber si se quedó vieja (ver src/lib/version.ts).
const build = process.env.GITHUB_SHA?.slice(0, 12) || String(Date.now());

export default defineConfig({
  base,
  worker: { format: 'es' },
  define: { __BUILD__: JSON.stringify(build), __VENTA__: 'false' },
  plugins: [
    react(),
    { name: 'version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) }); } },
    // Pages no conoce las rutas de la app: cada página legal el media kit y los links llevan su index.html para que su enlace abra sin error 404.
    {
      name: 'legal',
      apply: 'build',
      writeBundle(o) {
        for (const d of ['legal', 'legal/privacidad', 'legal/terminos', 'legal/ia', 'media-kit', 'links']) {
          mkdirSync(resolve(o.dir!, d), { recursive: true });
          cpSync(resolve(o.dir!, 'index.html'), resolve(o.dir!, d, 'index.html'));
        }
      }
    },
    // Card Studio es una app aparte con su propio service worker: su lista de archivos y su versión salen de los archivos.
    // En `img/` solo hay copias pequeñas con marca de agua: los originales son privados y salen al pagar (función `tarjetas`).
    {
      name: 'tarjetas',
      apply: 'build',
      writeBundle(o) {
        const dir = resolve(o.dir!, 'tarjetas');
        writeFileSync(resolve(dir, 'config.js'), `window.PP_API=${JSON.stringify(`${process.env.VITE_SUPABASE_URL ?? ''}/functions/v1/tarjetas`)};\n`);
        const files = (readdirSync(dir, { recursive: true, withFileTypes: true }))
          .filter((f) => f.isFile() && f.name !== 'sw.js')
          .map((f) => resolve(f.parentPath, f.name).slice(dir.length + 1).replaceAll('\\', '/')).sort();
        const hash = createHash('sha256');
        for (const f of files) hash.update(f).update(readFileSync(resolve(dir, f)));
        const code = readFileSync(resolve(import.meta.dirname, 'src/tarjetas-sw.js'), 'utf8')
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace('__FILES__', JSON.stringify(['./', ...files.filter((f) => f !== 'index.html' && !f.endsWith('.mp4'))]));
        writeFileSync(resolve(dir, 'sw.js'), code);
      }
    },
    // Segunda entrada del planner. Quien ya había visitado el portafolio tiene guardada una versión que no conoce /planner/ y lo
    // manda a la portada; las rutas de /tarjetas sí las deja pasar. Es la misma página, y al abrir la dirección queda en /planner/.
    {
      name: 'planner',
      apply: 'build',
      writeBundle(o) {
        const html = readFileSync(resolve(o.dir!, 'planner/index.html'), 'utf8').replace("base-uri 'none'", "base-uri 'self'").replace('<title>', `<base href="${base}planner/"><title>`);
        mkdirSync(resolve(o.dir!, 'tarjetas/planner'), { recursive: true });
        writeFileSync(resolve(o.dir!, 'tarjetas/planner/index.html'), html);
        // Y la página para darse de baja de los correos del planner.
        cpSync(resolve(o.dir!, 'planner/baja'), resolve(o.dir!, 'tarjetas/planner/baja'), { recursive: true });
        // Lo mismo para la página que vende «Mi Centro». La app que se vende se construye aparte (vite.venta.config.ts).
        writeFileSync(resolve(o.dir!, 'mi-centro/config.js'), `window.MC_API=${JSON.stringify(`${process.env.VITE_SUPABASE_URL ?? ''}/functions/v1/venta`)};\n`);
        mkdirSync(resolve(o.dir!, 'tarjetas/mi-centro'), { recursive: true });
        writeFileSync(resolve(o.dir!, 'tarjetas/mi-centro/index.html'), readFileSync(resolve(o.dir!, 'mi-centro/index.html'), 'utf8').replace('<title>', `<base href="${base}mi-centro/"><title>`));
      }
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'Dailin Creates',
        short_name: 'Dailin Creates',
        description: 'Centro de comando y portafolio UGC',
        lang: 'es',
        start_url: base + 'centro',
        scope: base,
        display: 'standalone',
        background_color: '#FAF3E3',
        theme_color: '#14110E',
        icons: [
          { src: 'icons/studio-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/studio-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/studio-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: { importScripts: ['push-sw.js'], navigateFallback: base + 'index.html', navigateFallbackDenylist: [new RegExp(`^${base}(tarjetas|planner|mi-centro)(/|\\?|$)`)], globIgnores: ['tarjetas/**', 'planner/**', 'mi-centro/**', 'icons/centro-*', '**/whisper*', '**/ort-*', '**/tesseract*', '**/worker.min*'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 }
    })
  ]
});
