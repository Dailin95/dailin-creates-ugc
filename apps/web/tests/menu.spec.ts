import { expect, test } from '@playwright/test';
import { fake } from './fake';
// El menú de íconos cabe entero (sin un ícono cortado abajo) y nada queda pegado arriba.
for (const [w, h] of [[820, 1180], [1180, 820], [1024, 768], [1366, 1024], [1366, 950], [1440, 900], [1280, 720]] as const)
  test(`menú completo en ${w} × ${h}`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: h });
    await fake(context, {});
    await page.goto('/centro');
    await expect(page.locator('.side .item').first()).toBeVisible();
    const m = await page.evaluate(() => {
      const s = document.querySelector('.side')!;
      return { over: s.scrollHeight - s.clientHeight, top: s.getBoundingClientRect().top, bell: document.querySelector('.bell')?.getBoundingClientRect().top ?? 99, item: document.querySelector('.side .item')!.getBoundingClientRect().height };
    });
    expect(m.over).toBeLessThanOrEqual(1);
    expect(m.top).toBeGreaterThanOrEqual(20);
    expect(m.bell).toBeGreaterThanOrEqual(20);
    expect(m.item).toBeGreaterThanOrEqual(44);
    await page.waitForTimeout(1200);
    if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/m-${w}x${h}.png` });
  });
