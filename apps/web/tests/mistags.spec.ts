import { expect, test } from '@playwright/test';
import { DEFAULT_SHELF, EMPTY_HERO, EMPTY_SITE, HERO_LOOK, readSite, type SiteTag } from '../src/lib/site';
import { fake, watch, type Cloud, type Tables } from './fake';

const base: Omit<SiteTag, 'p' | 'id'> = { es: 'Pídeme esto', en: 'Ask me this', shape: 'cursor', bg: '#FF7DB8', color: '', size: 100, rot: 0 };
const site = { ...EMPTY_SITE, tags: [{ ...base, id: 'uno', p: { at: 'services', x: 0, y: 10 }, w: { at: 'contact', x: 80, y: 12 } }] };
const form = { display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Hola', services: 'Videos\nGuiones', process: 'Brief\nGuion\nEntrega', contact_email: 'prueba@example.com', hero: { ...EMPTY_HERO, ...HERO_LOOK.estante, style: 'estante' as const, shelf: DEFAULT_SHELF }, site };
const DATA = (): Tables => ({
  portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Hola', contact_email: 'prueba@example.com', socials: {}, sections: [{ type: 'site', items: [site] }, { type: 'services', items: ['Videos', 'Guiones'] }], is_published: true }],
  portfolio_drafts: [{ content: form, rev: 1 }]
});
const shot = (n: string) => (process.env.SHOT ? `${process.env.SHOT}/${n}.png` : undefined);

test('lo guardado se lee con cuidado: una sección que no existe no rompe nada', () => {
  const t = readSite({ tags: [{ ...base, id: 'a', p: { at: 'services', x: 900, y: -4 } }, { ...base, id: 'b', p: { at: 'nada', x: 1, y: 1 } }, 'x'] }).tags;
  expect(t).toHaveLength(1);
  expect(t[0].p).toEqual({ at: 'services', x: 100, y: 0 });
  expect(readSite({}).tags).toEqual([]);
});

for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 800]] as const) {
  test(`un tag en una sección sale en su lugar, en su idioma y sin cortarse (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA());
    const errs = watch(page);
    await page.goto('/?lang=es');
    const seen = page.locator('.pfx-band .pfx-tag:visible');
    await expect(seen).toHaveCount(1);
    await expect(seen).toHaveText('Pídeme esto');
    expect(await seen.evaluate((e) => e.closest<HTMLElement>('[data-band]')?.dataset.band)).toBe(width < 700 ? 'services' : 'contact');
    await seen.scrollIntoViewIfNeeded();
    const b = (await seen.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(width);
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await expect(seen).toHaveText('Ask me this');
    expect(errs).toEqual([]);
  });
}

for (const [name, width, height] of [['iPhone', 390, 844], ['iPad', 820, 1180]] as const) {
  test(`poner, mover y cambiar tags encima de la página (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA());
    const errs = watch(page);
    await page.goto('/centro/portafolio?tags=1');
    const f = page.frameLocator('iframe[title="Tu portafolio"]');
    const tags = f.locator('.pfx-band .pfx-tag:visible');
    await expect(tags).toHaveCount(1);
    // Uno de «Mis tags»: cae en la sección que se está viendo.
    await f.locator('#proceso').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.locator('.ts-low').getByRole('button', { name: 'Poner ES + EN' }).click();
    await expect(tags).toHaveCount(2);
    const mine = tags.filter({ hasText: 'ES + EN' });
    expect(await mine.evaluate((e) => e.closest<HTMLElement>('[data-band]')?.dataset.band)).toBe('process');
    await page.locator('.ts-low').getByLabel('Español').fill('Lo que quiera');
    const mio = tags.filter({ hasText: 'Lo que quiera' });
    await expect(mio).toBeVisible();
    const a = (await mio.boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 70, a.y + a.height / 2 - 60, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    const b = (await mio.boundingBox())!;
    expect(Math.abs(b.x - a.x - 70)).toBeLessThan(6);
    expect(Math.abs(b.y - a.y + 60)).toBeLessThan(6);
    if (shot('x')) await page.screenshot({ path: shot(`poner-${width}`) });
    // En la computadora puede ir en otro lugar sin mover el del teléfono.
    await page.locator('.ts-top').getByRole('button', { name: 'Computadora' }).click();
    await page.getByRole('button', { name: 'Hecho' }).click();
    await page.getByRole('group', { name: 'Tags puestos' }).getByRole('button', { name: 'Lo que quiera' }).click();
    await page.waitForTimeout(700);
    if (shot('x')) await page.screenshot({ path: shot(`poner-ancho-${width}`) });
    await page.locator('.ts-low').getByRole('button', { name: 'Quitar' }).click();
    await expect(tags).toHaveCount(1);
    await page.locator('.ts-top').getByRole('button', { name: 'Listo' }).click();
    await expect(page.getByRole('button', { name: 'Mover mis tags (1)' })).toBeVisible();
    expect(errs).toEqual([]);
  });
}

test('un tag hecho en un dispositivo sale en el otro y entra en un post', async ({ browser }) => {
  const cloud: Cloud = new Map();
  const dev = async (width: number) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: 'es', serviceWorkers: 'block' });
    await fake(ctx, {}, cloud);
    const p = await ctx.newPage();
    return { p, errs: watch(p) };
  };
  const a = await dev(390);
  await a.p.goto('/centro/tags');
  await expect(a.p.getByRole('button', { name: 'Editar Skincare' })).toBeVisible();
  await a.p.getByRole('button', { name: '+ Flechita izquierda' }).click();
  await a.p.getByLabel('Español').fill('Mi favorito');
  await expect.poll(() => [...cloud].find(([k]) => k.endsWith('estilo/tags.json'))?.[1].body.toString() ?? '').toContain('Mi favorito');
  if (shot('x')) await a.p.screenshot({ path: shot('mistags'), fullPage: true });
  const b = await dev(820);
  await b.p.goto('/centro/portadas?t=texto');
  const put = b.p.getByRole('button', { name: 'Poner Mi favorito' });
  await put.click();
  await expect(b.p.locator('textarea.ds-text')).toHaveValue('Mi favorito');
  await b.p.waitForTimeout(500);
  if (shot('x')) await b.p.screenshot({ path: shot('post-tag') });
  await b.p.getByRole('button', { name: 'Flechita derecha' }).click();
  await b.p.getByRole('button', { name: 'Guardar en Mis tags' }).click();
  await expect.poll(() => ([...cloud].find(([k]) => k.endsWith('estilo/tags.json'))?.[1].body.toString().match(/Mi favorito/g) ?? []).length).toBe(2);
  if (shot('x')) {
    await b.p.mouse.click(700, 150);
    await b.p.waitForTimeout(400);
    await b.p.screenshot({ path: shot('post-tag2') });
  }
  expect([...a.errs, ...b.errs]).toEqual([]);
});
