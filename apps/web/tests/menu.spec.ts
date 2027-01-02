import { expect, test } from '@playwright/test';
import { fake } from './fake';
// El menú de íconos cabe entero (sin un ícono cortado abajo) y nada queda pegado arriba ni debajo de la hora del iPad.
for (const sat of [0, 32]) for (const [w, h] of [[820, 1180], [1180, 820], [1024, 768], [1366, 1024], [1366, 1045], [1366, 950], [1366, 940], [1440, 900], [1280, 820], [1280, 720]] as const)
  test(`menú completo en ${w} × ${h}${sat ? ' con la barra de la hora' : ''}`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: h });
    await fake(context, {});
    await page.goto('/centro');
    await page.addStyleTag({ content: `:root{--sat:${sat}px!important}` });
    await expect(page.locator('.side .item').first()).toBeVisible();
    const m = await page.evaluate(() => {
      const s = document.querySelector('.side')!;
      const top = (q: string) => document.querySelector(q)?.getBoundingClientRect().top ?? 99;
      return { over: s.scrollHeight - s.clientHeight, tops: [top('.side'), top('.main'), top('.bell'), top('.find-bar')], item: document.querySelector('.side .item')!.getBoundingClientRect().height };
    });
    if (h > 720 || !sat) expect(m.over).toBeLessThanOrEqual(1);
    for (const t of m.tops) expect(t).toBeGreaterThanOrEqual(sat + 24);
    expect(m.item).toBeGreaterThanOrEqual(43.9); // 44 px; Chrome a veces mide 43,99999
    await page.waitForTimeout(1200);
    if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/m-${w}x${h}-${sat}.png` });
  });

test('la página de «Mi Centro» deja libre la barra de la hora', async ({ page }) => {
  await page.setViewportSize({ width: 798, height: 1148 });
  await page.goto('/mi-centro/');
  await page.addStyleTag({ content: ':root{--sat:32px!important}' });
  expect(await page.locator('.top .logo').evaluate((e) => e.getBoundingClientRect().top)).toBeGreaterThanOrEqual(56);
  if (process.env.FOTOS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.FOTOS}/mc.png` }); }
});
