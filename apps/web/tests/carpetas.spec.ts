import { expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';
import { FOLDERS } from '../src/components/Folders';
import { HUBS } from '../src/lib/modules';
import { fake, watch } from './fake';

test('cada carpeta es de una sección distinta y tiene su dibujo', () => {
  expect(new Set(FOLDERS.map((f) => f[0])).size).toBe(10);
  expect(new Set(FOLDERS.map((f) => f[1])).size).toBe(10);
  for (const [hub, art] of FOLDERS) {
    expect(HUBS.some((h) => h.label === hub), hub).toBe(true);
    expect(existsSync(`public/carpetas/${art}.webp`), art).toBe(true);
  }
});

for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1280, 850]] as const) {
  test(`Mis carpetas en ${width}: se ven, caben y abren lo suyo`, async ({ page, context }, info) => {
    await page.setViewportSize({ width, height });
    await fake(context);
    const errs = watch(page);
    await page.goto('/centro');
    const links = page.locator('.folds-grid a');
    await expect(links).toHaveCount(10);
    await page.locator('.folds').scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator('.folds-grid img').evaluateAll((l) => l.every((i) => (i as HTMLImageElement).naturalWidth === 480))).toBe(true);
    const bad = await links.evaluateAll((l) => l.filter((a) => { const r = a.getBoundingClientRect(); const s = a.querySelector('span')!; return r.height < 44 || r.left < 0 || r.right > innerWidth || s.scrollWidth > s.clientWidth + 1; }).map((a) => a.textContent));
    expect(bad).toEqual([]);
    await page.waitForTimeout(900);
    await page.screenshot({ path: info.outputPath('inicio.png'), fullPage: width < 1000 });
    // Al volver a cargar, el Centro recuerda la última pantalla: por eso se regresa con «Atrás».
    for (const [i, [hub]] of FOLDERS.entries()) {
      await links.nth(i).click();
      await expect(page).toHaveURL(new RegExp(`${HUBS.find((h) => h.label === hub)!.tabs[0].to}$`));
      await page.goBack();
      await expect(links).toHaveCount(10);
    }
    expect(errs).toEqual([]);
  });
}
