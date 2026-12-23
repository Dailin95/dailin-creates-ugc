import { defineConfig } from '@playwright/test';

// Recorre la app ya construida con un Supabase de mentira: nunca toca datos reales.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: process.env.CI ? 3 : 2,
  timeout: 45_000,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: 'http://127.0.0.1:4179', channel: 'chrome', locale: 'es', timezoneId: 'America/New_York', serviceWorkers: 'block' },
  webServer: { command: 'npx vite preview --outDir .smoke --port 4179 --strictPort --host 127.0.0.1', url: 'http://127.0.0.1:4179', reuseExistingServer: false }
});
