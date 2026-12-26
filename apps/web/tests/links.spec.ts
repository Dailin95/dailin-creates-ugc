import { expect, test } from '@playwright/test';
import { fake, watch, type Tables } from './fake';

const kit = (over: object = {}) => ({ id: 'k1', title: 'Dailin Creates UGC', language: 'es', is_published: true, content: { intro: 'Presentación de prueba', niches: 'Skincare\nTech', services: 'Videos', email: 'prueba@example.com', instagram: '@prueba', tiktok: '@prueba', media: ['x/mediakit/no-existe.mp4', 'site/colecciones/reel-curology.mp4'] }, ...over });
const data = (kits: object[]): Tables => ({
  portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Hola', contact_email: 'prueba@example.com', socials: {}, sections: [], is_published: true }],
  portfolio_items: [{ title: 'Curology: parches y gel', title_en: 'Curology: patches & gel', description: 'Muestra propia, no pagada', media_path: 'site/colecciones/reel-curology.mp4', media_kind: 'video', is_published: true }],
  media_kits: kits as Tables[string]
});

for (const width of [320, 390, 820, 1280]) {
  test(`se copian los dos links y el del media kit abre (${width})`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 844 });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await fake(context, data([kit()]));
    const errs = watch(page);
    await page.goto('/centro');
    const clip = () => page.evaluate(() => navigator.clipboard.readText());
    const origin = new URL(baseURL ?? page.url()).origin;
    await page.getByRole('button', { name: 'Copiar link de Portafolio' }).click();
    await expect.poll(clip).toBe(`${origin}/`);
    await page.getByRole('button', { name: 'Copiar link de Media kit' }).click();
    await expect.poll(clip).toBe(`${origin}/media-kit`);
    const out = await page.locator('.sl').evaluate((e) => [...e.querySelectorAll('a,button')].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right).length);
    expect(out).toBe(0);
    if (process.env.SHOTS) await page.locator('.sl').screenshot({ path: `${process.env.SHOTS}/hoy-${width}.png` });

    await page.goto(await clip());
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dailin Creates UGC');
    await expect(page.getByText('Presentación de prueba')).toBeVisible();
    // Un archivo que ya no existe no deja un hueco.
    await expect(page.locator('.mk-gallery video')).toHaveCount(1);
    // Las redes van detrás de botones, sin el usuario escrito.
    const nets = page.locator('.mk-links');
    await expect(nets.getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://instagram.com/prueba');
    await expect(nets.getByRole('link', { name: 'TikTok' })).toHaveAttribute('href', 'https://tiktok.com/@prueba');
    await expect(nets).not.toContainText('prueba');
    // Una muestra del portafolio lleva siempre su aviso.
    await expect(page.locator('.mk-gallery')).toContainText('Muestra propia, no pagada');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/kit-${width}.png`, fullPage: true });
    expect(errs).toEqual([]);
  });
}

test('un media kit oculto no se deja copiar; al publicarlo aparece su botón', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fake(context, data([kit({ is_published: false })]));
  await page.goto('/centro');
  await expect(page.getByRole('button', { name: 'Copiar link de Portafolio' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copiar link de Media kit' })).toHaveCount(0);
  await page.locator('.sl-row', { hasText: 'Media kit' }).getByRole('link', { name: 'Publicarlo' }).click();
  await expect(page).toHaveURL(/centro\/media-kit/);
  const sent = page.waitForRequest((r) => r.method() === 'PATCH' && r.url().includes('media_kits'));
  await page.getByRole('button', { name: 'Publicar y tener mi link' }).click();
  expect((await sent).postDataJSON()).toMatchObject({ is_published: true, title: 'Dailin Creates UGC' });
  await expect(page.getByRole('button', { name: 'Copiar link de Media kit' })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/editor.png` });
});

test('sin nada publicado, el enlace lo dice', async ({ page, context }) => {
  await fake(context, data([]));
  await page.goto('/media-kit?lang=es');
  await expect(page.getByText('no está disponible por ahora')).toBeVisible();
});

test('cada idioma sale con sus textos', async ({ page, context }) => {
  await fake(context, data([kit(), kit({ id: 'k2', language: 'en', content: { intro: 'Test intro', media: ['site/colecciones/reel-curology.mp4'] } })]));
  await page.goto('/media-kit?lang=en');
  await expect(page.getByText('Test intro')).toBeVisible();
  await expect(page.locator('.mk-gallery')).toContainText('Self-made sample, not sponsored');
  await page.getByRole('button', { name: 'ES' }).click();
  await expect(page.getByText('Presentación de prueba')).toBeVisible();
});
