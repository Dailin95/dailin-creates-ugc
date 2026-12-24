import { expect, test } from '@playwright/test';
import { DEFAULT_SHELF, EMPTY_HERO, FIRST_LOOK, HERO_LOOK, PAGE_LOOK, accentFor, readHero } from '../src/lib/site';
import { fake, watch, type Tables } from './fake';

const hero = { ...EMPTY_HERO, ...HERO_LOOK.estante, style: 'estante', shelf: DEFAULT_SHELF };
const DATA: Tables = {
  portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC en español e inglés para marcas de belleza, bienestar y tech.', bio: 'Hola', contact_email: 'prueba@example.com', socials: { instagram: 'dailincreatesugc', tiktok: 'dailincreatesugc' }, sections: [{ type: 'hero', items: [hero] }], is_published: true }]
};

for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 800]] as const) {
  test(`portada con productos: tocar uno cambia el teléfono (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    const errs = watch(page);
    await page.goto('/?lang=es');
    const dev = page.locator('.pfx-dev');
    await expect(dev.locator('video')).toHaveAttribute('src', /parches-foto\.mp4$/);
    await page.getByRole('button', { name: /gel humectante/i }).click();
    await expect(dev.locator('img')).toHaveAttribute('src', /gel-foto\.webp$/);
    await expect(dev).toContainText('Muestra propia, no pagada');
    const out = await page.evaluate(() => [...document.querySelectorAll('.pfx-prod,.pfx-dev,.pfx-hero h1 span')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > window.innerWidth + 1); }).map((e) => e.className || e.textContent));
    expect(out).toEqual([]);
    expect(errs).toEqual([]);
  });
}

test('en el editor se cambia de estilo de portada y vuelve', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fake(context, DATA);
  const errs = watch(page);
  await page.goto('/centro/portafolio');
  await expect(page.locator('.he-stage .pfx-dev')).toBeVisible();
  await page.getByRole('button', { name: 'Mi foto' }).click();
  await expect(page.locator('.he-stage .pfx-dev')).toHaveCount(0);
  await page.getByRole('button', { name: 'Teléfono y productos' }).click();
  await expect(page.locator('.he-stage .pfx-dev')).toBeVisible();
  await page.locator('.he-prod summary').first().click();
  await page.getByRole('button', { name: 'Quitar' }).first().click();
  await expect(page.locator('.he-stage .pfx-prod')).toHaveCount(DEFAULT_SHELF.length - 1);
  expect(errs).toEqual([]);
});

test('el color de la página acompaña a la portada, sin pisar uno propio', () => {
  expect(accentFor('clasica', 'estante', PAGE_LOOK.clasica.accent)).toBe(PAGE_LOOK.estante.accent);
  expect(accentFor('estante', 'clasica', PAGE_LOOK.estante.accent)).toBe(PAGE_LOOK.clasica.accent);
  expect(accentFor('clasica', 'estante', '#8A1230')).toBe('#8A1230');
});

test('un producto guardado antes con «ai» conserva su aviso de IA', () => {
  const old = { style: 'estante', shelf: [{ id: 'a', path: 'site/x.webp', media: 'site/y.webp', es: 'A', en: 'A', ai: true, size: 50 }] };
  expect(readHero(old).shelf[0].tag).toBe('ia');
});

test('mientras carga, la página sale con el color de la portada y sin textos de relleno', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fake(context, DATA);
  const errs = watch(page);
  let go = () => {};
  const gate = new Promise<void>((r) => { go = r; });
  await context.route('**/rest/v1/portfolio_settings*', async (r) => { await gate; await r.fallback(); });
  await page.goto('/?lang=es');
  const wait = page.locator('.pfx-wait');
  await expect(wait).toBeVisible();
  expect(await wait.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('59, 115, 189');
  expect(await page.locator('body').innerText()).toBe('');
  go();
  await expect(page.locator('.pfx-dev')).toBeVisible();
  await expect(wait).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('los colores que esperan son los de la portada publicada', () => {
  expect(FIRST_LOOK).toEqual({ bg: HERO_LOOK.estante.bg, accent: PAGE_LOOK.estante.accent, foot: PAGE_LOOK.estante.foot, shelf: true });
});
