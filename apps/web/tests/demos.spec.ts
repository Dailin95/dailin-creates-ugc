import { expect, test } from '@playwright/test';
import { fake, watch } from './fake';

const demo = (name: string, cover: string) => ({ name, url: `https://example.com/${cover}`, type: 'Tienda online', type_en: 'E-commerce', text: `Texto de ${name}, con una línea o dos para ver cuánto ocupa en la pantalla del teléfono.`, text_en: `About ${name}.`, cover: `site/colecciones/web-${cover}.webp`, button: 'Explore Live Demo', ai: true, hidden: false });
const DATA = {
  portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Creo contenido de skincare, bienestar y tech para marcas.', contact_email: 'prueba@example.com', socials: {}, sections: [{ type: 'projects', items: [demo('Red Mile Deli', 'red-mile-deli'), demo('SOVA', 'sova'), demo('Golden Grid', 'golden-grid'), demo('La Vie in Pink', 'la-vie-in-pink'), demo('Marea Wigs Miami', 'marea-wigs'), demo('Casa Brownie', 'casa-brownie')] }], is_published: true }],
  portfolio_items: []
};
for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1280, 800]] as const) {
  test(`demos en coverflow: tocar, flechas, teclado y dedo (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    const errs = watch(page);
    await page.goto('/?lang=es');
    const flow = page.locator('.pfx-cf');
    const title = flow.locator('.pfx-cf-info .on h3');
    const card = (n: string) => flow.locator('.pfx-cf-card', { has: page.locator(`img[src*="${n}"]`) });
    await flow.scrollIntoViewIfNeeded();
    await expect(title).toHaveText('Red Mile Deli');
    if (process.env.SHOT) {
      await page.waitForTimeout(1300);
      await page.locator('#web').screenshot({ path: `${process.env.SHOT}/demos-${width}.png` });
      await page.locator('#sobre-mi').scrollIntoViewIfNeeded();
      await page.waitForTimeout(1200);
      await page.locator('#sobre-mi').screenshot({ path: `${process.env.SHOT}/sobre-${width}.png` });
      await flow.scrollIntoViewIfNeeded();
    }
    // Un demo de al lado pasa al centro y no abre nada.
    const box = (await flow.locator('.pfx-cf-stage').boundingBox())!;
    await page.mouse.click(box.x + box.width - 14, box.y + box.height / 2);
    await expect(title).not.toHaveText('Red Mile Deli');
    expect(context.pages()).toHaveLength(1);
    const second = await title.textContent();
    await flow.getByRole('button', { name: 'Demo anterior' }).click();
    await expect(title).not.toHaveText(second!);
    while ((await title.textContent()) !== 'Red Mile Deli') await flow.getByRole('button', { name: 'Demo anterior' }).click();
    // Da la vuelta y las flechas del teclado mueven el foco.
    await card('red-mile').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(title).toHaveText('Casa Brownie');
    await expect(card('casa-brownie')).toBeFocused();
    // Deslizar cambia de demo, sin abrirlo.
    await page.waitForTimeout(900);
    const now = (await flow.locator('.pfx-cf-stage').boundingBox())!;
    await page.mouse.move(now.x + now.width / 2 + 40, now.y + now.height / 2);
    await page.mouse.down();
    await page.mouse.move(now.x + now.width / 2 - 60, now.y + now.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(title).toHaveText('Red Mile Deli');
    expect(context.pages()).toHaveLength(1);
    // El del centro y el botón abren el demo.
    await expect(card('red-mile')).toHaveAttribute('href', 'https://example.com/red-mile-deli');
    await expect(flow.locator('.pfx-cf-bar a')).toHaveAttribute('href', 'https://example.com/red-mile-deli');
    await page.waitForTimeout(900);
    const [tab] = await Promise.all([context.waitForEvent('page'), card('red-mile').click()]);
    await tab.close();
    const bar = await flow.locator('.pfx-cf-bar button').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect()).map((r) => [r.left, r.right]));
    expect(bar[0][0]).toBeGreaterThanOrEqual(8);
    expect(bar[1][1]).toBeLessThanOrEqual(width - 8);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errs).toEqual([]);
  });
}
