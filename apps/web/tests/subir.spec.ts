import { expect, test } from '@playwright/test';
import type { BrowserContext } from '@playwright/test';
import { fake, watch, type Tables } from './fake';

/** Un Google Drive de mentira: crea carpetas y recibe archivos. `slow` tarda para poder sumar más mientras sube. */
async function drive(ctx: BrowserContext, bad: string[] = []) {
  const got: string[] = [];
  let n = 0;
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  await ctx.route('https://mock.supabase.co/functions/v1/drive-auth', (r) => r.fulfill({ status: 200, headers: H, json: { access_token: 't', expires_in: 3600, scope: 'https://www.googleapis.com/auth/drive.file' } }));
  await ctx.route('https://www.googleapis.com/**', async (r) => {
    const q = r.request();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: H, body: '' });
    const u = new URL(q.url());
    if (u.pathname.startsWith('/upload/') && q.method() === 'POST') return r.fulfill({ status: 200, headers: { ...H, location: `https://www.googleapis.com/sesion/${++n}` }, body: '' });
    if (u.pathname.startsWith('/sesion/')) {
      await new Promise((ok) => setTimeout(ok, 350));
      const body = (q.postDataBuffer() ?? Buffer.alloc(0)).toString();
      if (bad.includes(body)) {
        bad.splice(bad.indexOf(body), 1);
        return r.fulfill({ status: 400, headers: H, body: '' });
      }
      got.push(body);
      return r.fulfill({ status: 200, headers: H, json: { id: `f${n}`, webViewLink: 'https://drive.google.com/x' } });
    }
    return r.fulfill({ status: 200, headers: H, json: { id: `carpeta${++n}`, trashed: false, files: [] } });
  });
  return got;
}
const clip = (name: string, body: string) => ({ name, mimeType: 'video/mp4', buffer: Buffer.from(body) });
const DATA: Tables = { media_assets: [{ id: 'a', filename: 'viejo.mp4', project_name: 'Boynton', kind: 'video', theme: 'Naturaleza', drive_file_id: 'd1', size_bytes: 9, notes: 'Archivo original: viejo.mp4' }] };

for (const [name, width, height] of [['iPhone', 390, 844], ['iPad', 820, 1180]] as const) {
  test(`subir varios clips cortos, sumar más a mitad y reintentar el que falla (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    const got = await drive(context, ['dos']);
    const errs = watch(page);
    await page.goto('/centro/galeria');
    await page.getByText('Subir videos a un tema').click();
    const input = page.locator('.gal-file input');
    // Sin tema: lo escogido espera, no se pierde.
    await input.setInputFiles([clip('IMG_1.MOV', 'uno'), clip('IMG_2.MOV', 'dos')]);
    await expect(page.getByText('2 videos listos')).toBeVisible();
    await page.locator('.gal-up select').first().selectOption('Naturaleza');
    await page.getByRole('button', { name: 'Subir a Naturaleza' }).click();
    await expect(page.getByText(/Subiendo 1 de 2/)).toBeVisible();
    // Mientras sube, entran más.
    await input.setInputFiles([clip('IMG_3.MOV', 'tres'), clip('viejo.mp4', '123456789')]);
    await expect(page.locator('.gal-jobs li')).toHaveCount(4);
    await expect(page.getByRole('button', { name: 'Reintentar (1)' })).toBeVisible({ timeout: 30_000 });
    expect(got).toEqual(['uno', 'tres']);
    await expect(page.getByText('Ya estaba en «Boynton»')).toBeVisible();
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/subir-${width}.png` });
    await page.getByRole('button', { name: 'Reintentar (1)' }).click();
    await expect.poll(() => got.length, { timeout: 20_000 }).toBe(3);
    await expect(page.locator('.gal-jobs li.ok')).toHaveCount(4);
    // Un archivo que llega vacío (sigue en iCloud) lo dice.
    await input.setInputFiles([clip('IMG_9.MOV', '')]);
    await expect(page.getByRole('alert').filter({ hasText: 'iCloud' })).toBeVisible();
    expect(errs).toEqual([]);
  });
}
