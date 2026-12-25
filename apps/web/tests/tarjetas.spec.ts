import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ART } from '../src/lib/cardlist';
import { fake, watch } from './fake';

// Card Studio trabaja con su propio service worker, así que aquí sí se permite.
test.use({ serviceWorkers: 'allow' });
const DOT = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64');
const DIR = process.env.TARJETAS; // carpeta con los diseños de verdad, solo para mirar cómo se ve
const ZIP = process.env.TARJETAS_ZIP; // el .zip que ella sube, para probar que se abre
const files = () => ART.map((name) => ({ name, mimeType: 'image/webp', buffer: DIR ? readFileSync(`${DIR}/${name}`) : DOT }));

test('los diseños privados no están en el repo ni en el sitio', () => {
  expect(ART.length).toBe(109);
  expect(new Set(ART).size).toBe(109);
  expect(readFileSync('public/tarjetas/index.html', 'utf8')).toContain(`length<${ART.length})`);
  for (const root of ['public/tarjetas', '.smoke/tarjetas']) {
    expect(existsSync(`${root}/img`)).toBe(false);
    expect((readdirSync(root, { recursive: true }) as string[]).filter((f) => /\.(webp|jpe?g|zip)$/.test(f))).toEqual([]);
  }
});

for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const)
  test(`Card Studio: subir los diseños, abrir, escribir y volver (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    const cloud = await fake(context);
    const errs = watch(page);
    const bad: string[] = [];
    page.on('response', (r) => { if (r.url().includes('/tarjetas/') && r.status() >= 400) bad.push(r.url()); });
    // Entrar directo sin preparar el dispositivo lleva al Centro, no a una app rota.
    await page.goto('/tarjetas/');
    await expect(page).toHaveURL(/\/centro\/tarjetas/);
    await expect(page.getByRole('heading', { name: 'Falta subir tus diseños' })).toBeVisible();
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/puerta-${width}.png` });
    await page.goto('/centro/tarjetas');
    await page.locator('.tj input[type=file]').setInputFiles([{ name: 'otra.webp', mimeType: 'image/webp', buffer: DOT }]);
    await expect(page.getByText('no trae los diseños')).toBeVisible();
    await page.locator('.tj input[type=file]').setInputFiles(ZIP ?? files());
    await expect(page.getByRole('heading', { name: 'Lista para usar' })).toBeVisible();
    expect([...cloud.keys()].filter((k) => k.includes('/tarjetas/')).length).toBe(109);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/lista-${width}.png` });
    await page.getByRole('button', { name: 'Abrir Card Studio' }).click();
    await expect(page).toHaveURL(/\/tarjetas\/$/);
    await expect(page.locator('.tile')).toHaveCount(8);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#home nav > *, #home h1, .tile')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).length)).toBe(0);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/app-${width}.png` });
    for (let i = 0; i < 8; i++) {
      await page.locator('.tile').nth(i).click();
      await page.locator('#f-to').fill(`Prueba ${i}`);
      for (const n of [1, 2, 3]) await page.locator('#scn button').nth(n).click();
      await page.waitForTimeout(700);
      if (process.env.SHOT && i === 1) await page.screenshot({ path: `${process.env.SHOT}/editor-${width}.png` });
      expect(await page.evaluate(() => (window as unknown as { PPBuild: () => Promise<string> }).PPBuild().then((h) => h.length))).toBeGreaterThan(20_000);
      await page.locator('#back').click();
    }
    await expect(page.locator('.dr')).toHaveCount(8);
    // Sin internet sigue abriendo, con sus diseños y sus tarjetas.
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.dr')).toHaveCount(8);
    await context.setOffline(false);
    await page.locator('#centro').click();
    await expect(page).toHaveURL(/\/centro\/tarjetas$/);
    await expect(page.getByRole('heading', { name: 'Lista para usar' })).toBeVisible();
    expect(bad).toEqual([]);
    expect(errs).toEqual([]);
  });

test('en otro dispositivo se bajan solos', async ({ page, context }) => {
  const cloud = new Map(files().map((f) => [`00000000-0000-0000-0000-000000000001/tarjetas/${f.name}`, { body: f.buffer, at: '2026-12-25T00:00:00Z' }]));
  await fake(context, {}, cloud);
  await page.goto('/tarjetas/');
  await expect(page.locator('.tile')).toHaveCount(8);
  await expect(page).toHaveURL(/\/tarjetas\/$/);
});
