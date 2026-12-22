import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.VITE_BASE_PATH || '/';
// Cada publicación lleva su número: la app lo compara para saber si se quedó vieja (ver src/lib/version.ts).
const build = process.env.GITHUB_SHA?.slice(0, 12) || String(Date.now());

export default defineConfig({
  base,
  worker: { format: 'es' },
  define: { __BUILD__: JSON.stringify(build) },
  plugins: [
    react(),
    { name: 'version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) }); } },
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
      workbox: { importScripts: ['push-sw.js'], navigateFallback: base + 'index.html', globIgnores: ['**/whisper*', '**/ort-*', '**/tesseract*', '**/worker.min*'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 }
    })
  ]
});
