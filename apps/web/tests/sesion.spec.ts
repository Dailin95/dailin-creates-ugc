import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { fake, watch, type Tables } from './fake';

const UID = '00000000-0000-0000-0000-000000000001';
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const DATA: Tables = { brand_notes: [{ id: 'n1', section: 'meta', body: 'Una meta de prueba', created_at: '2026-12-20T00:00:00Z' }] };

/** Entra de verdad por la pantalla de login. `full`: el teléfono pierde lo guardado un momento después, como un iPhone lleno. */
async function setup(ctx: BrowserContext, full: boolean, noBox = full) {
  await fake(ctx, DATA);
  const exp = Math.floor(Date.now() / 1000) + 36_000;
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, exp, role: 'authenticated' })}.x`;
  const anon: string[] = [];
  await ctx.route('https://mock.supabase.co/auth/v1/token**', (r) => r.fulfill({ status: 200, headers: H, json: { access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 36_000, expires_at: exp, user: { id: UID, aud: 'authenticated', role: 'authenticated', email: 'prueba@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } } }));
  ctx.on('request', (q) => { if (q.url().includes('/rest/v1/') && q.method() !== 'OPTIONS' && !(q.headers().authorization ?? '').includes(token)) anon.push(q.url()); });
  if (noBox) await ctx.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (n: string, v?: number) { if (n === 'dc_sesion') throw new Error('lleno'); return open.call(this, n, v); };
  });
  await ctx.addInitScript((lose) => {
    if (!sessionStorage.getItem('ya')) { localStorage.removeItem('sb-mock-auth-token'); sessionStorage.setItem('ya', '1'); } else localStorage.removeItem('sb-mock-auth-token');
    if (!lose) return;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      set.call(this, k, v);
      if (this === localStorage && k.startsWith('sb-')) setTimeout(() => localStorage.removeItem(k), 30);
    };
  }, full);
  return anon;
}
async function enter(page: Page) {
  await page.goto('/centro/login');
  await page.locator('input[type=email]').fill('prueba@example.com');
  await page.locator('input[type=password]').fill('una-clave-de-prueba');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
}

for (const width of [320, 390, 820]) {
  test(`teléfono lleno: la sesión no se pierde, todo se pide con ella y avisa (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 844 });
    const anon = await setup(context, true);
    const errs = watch(page);
    await enter(page);
    await expect(page.getByRole('alert').filter({ hasText: 'está lleno' })).toBeVisible({ timeout: 15_000 });
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/lleno-${width}.png` });
    await page.getByRole('button', { name: 'Cerrar aviso' }).click();
    // Recargar tampoco la saca.
    anon.length = 0;
    await page.goto('/centro/mi-marca');
    await expect(page).not.toHaveURL(/login/);
    await page.waitForTimeout(2500);
    expect(anon).toEqual([]);
    expect(errs).toEqual([]);
  });
}

test('teléfono con espacio: se guarda como siempre, sin avisos, y salir la cierra', async ({ page, context }) => {
  const anon = await setup(context, false);
  await enter(page);
  await page.waitForTimeout(4000);
  expect(anon).toEqual([]);
  expect(await page.evaluate(() => Boolean(localStorage.getItem('sb-mock-auth-token')))).toBe(true);
  await expect(page.getByText('está lleno')).toHaveCount(0);
  await page.goto('/centro/ajustes');
  await page.getByRole('button', { name: /cerrar sesi|salir/i }).first().click();
  await expect(page).toHaveURL(/login/);
  expect(await page.evaluate(() => [localStorage.getItem('sb-mock-auth-token'), sessionStorage.getItem('sb-mock-auth-token')])).toEqual([null, null]);
});

test('se pierde lo guardado y se cierra la app: al abrirla sigue adentro; al salir, ya no', async ({ page, context }) => {
  const anon = await setup(context, true, false);
  await enter(page);
  await page.waitForTimeout(3000);
  // Se guardó en el otro lado: no hay aviso de falta de espacio.
  await expect(page.getByText('está lleno')).toHaveCount(0);
  await page.close();
  // Otra pestaña no trae la memoria ni el `sessionStorage` de la anterior, igual que reabrir la app.
  const again = await context.newPage();
  await again.addInitScript(() => sessionStorage.setItem('ya', '1'));
  anon.length = 0;
  await again.goto('/centro/ajustes');
  await again.waitForTimeout(2500);
  await expect(again).not.toHaveURL(/login/);
  expect(anon).toEqual([]);
  await again.getByRole('button', { name: /cerrar sesi|salir/i }).first().click();
  await expect(again).toHaveURL(/login/);
  await again.goto('/centro');
  await expect(again).toHaveURL(/login/);
});
