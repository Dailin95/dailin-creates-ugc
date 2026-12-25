import { expect, test } from '@playwright/test';
import { DEFAULT_SHELF, EMPTY_HERO, EMPTY_SITE, HERO_LOOK, readSite } from '../src/lib/site';
import { fake, watch, type Tables } from './fake';

const data = (skin?: string): Tables => ({
  portfolio_items: [{ id: 'v1', title: 'Curology: parches y gel', description: 'Muestra propia, no pagada', category: 'Skincare y belleza', brand_name: null, sort_order: 0, is_published: true, media_path: 'site/colecciones/reel-curology.mp4', media_kind: 'video', title_en: null }],
  portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Hola', contact_email: 'prueba@example.com', socials: {}, is_published: true, sections: [
    { type: 'hero', items: [{ ...EMPTY_HERO, ...HERO_LOOK.estante, style: 'estante', shelf: DEFAULT_SHELF }] },
    { type: 'packages', items: [{ name: 'Paquete de prueba', text: 'Texto', price: '$1' }] },
    { type: 'site', items: [{ ...EMPTY_SITE, skin }] }
  ] }]
});

test('sin guardar nada, la página va a juego con la portada; se puede volver a un solo fondo', () => {
  expect(readSite({}).skin).toBe('pop');
  expect(readSite({ skin: 'clara' }).skin).toBe('clara');
});

for (const width of [320, 390, 820, 1280]) {
  test(`la página sigue el azul de la portada sin cambiarla (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 844 });
    await fake(context, data());
    const errs = watch(page);
    await page.goto('/?lang=es');
    const bg = (b: string) => page.locator(`[data-band=${b}]`).evaluate((e) => getComputedStyle(e).backgroundColor);
    await expect(page.locator('[data-band=services]')).toBeAttached();
    expect(await bg('services')).toBe('rgb(220, 231, 246)');
    expect(await page.locator('.pfx-hero').evaluate((e) => getComputedStyle(e).getPropertyValue('--hb').trim())).toBe(HERO_LOOK.estante.bg);
    // Los videos siguen dentro de un teléfono y se abren.
    await page.locator('#ugc .pfx-phone').first().click();
    await expect(page.getByRole('dialog').locator('.pfx-screen video')).toBeVisible();
    await page.keyboard.press('Tab');
    await page.locator('.pfx-x').click();
    const out = await page.evaluate(() => [...document.querySelectorAll('.pfx-band :is(h2,h2 i,.pfx-pack,.pfx-pill,input:not(.pfx-hp),textarea)')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.left < 0 || r.right > window.innerWidth); }).map((e) => e.textContent));
    expect(out).toEqual([]);
    expect(errs).toEqual([]);
  });
}
