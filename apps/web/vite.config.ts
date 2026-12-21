import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  worker: { format: 'es' },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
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
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }]
      },
      workbox: { importScripts: ['push-sw.js'], navigateFallback: base + 'index.html', globIgnores: ['**/whisper*', '**/ort-*', '**/mediabunny*'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 }
    })
  ]
});
