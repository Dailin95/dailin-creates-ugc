import { expect, test } from '@playwright/test';
import { DEFAULT_SHELF, DEFAULT_TAGS, EMPTY_HERO, HERO_LOOK, readHero, readSite } from '../src/lib/site';
import { fake, watch, type Tables } from './fake';

const hero = { ...EMPTY_HERO, ...HERO_LOOK.estante, style: 'estante', shelf: DEFAULT_SHELF, tags: [{ id: 'a', es: 'Piel real', en: 'Real skin', shape: 'cursor', bg: '#1F4379', color: '', x: 0, y: 20, size: 100, rot: 0 }, { id: 'b', es: 'Un tag con bastante texto', en: '', shape: 'pildora', bg: '#F6D66B', color: '', x: 100, y: -20, size: 100, rot: 0 }] };
const DATA: Tables = { portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC para marcas', bio: 'Hola', contact_email: 'prueba@example.com', socials: {}, sections: [{ type: 'hero', items: [hero] }], is_published: true }] };

test('sin guardar salen los tags de inicio; si los quitó todos, no vuelven', () => {
  expect(readHero({ style: 'estante' }).tags).toEqual(DEFAULT_TAGS);
  expect(readHero({ style: 'estante', tags: [] }).tags).toEqual([]);
  expect(readHero({ tags: [{ es: 'x', bg: 'rojo', shape: 'otra', x: 900 }] }).tags[0]).toMatchObject({ bg: '#F9F7F2', shape: 'pildora', x: 100 });
  expect(readSite({}).type).toBe('cartel');
  expect(readSite({ type: 'recta' }).type).toBe('recta');
});

for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 800]] as const) {
  test(`mini tags: se leen, van en su idioma y no se cortan (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    const errs = watch(page);
    await page.goto('/?lang=es');
    const tag = page.locator('.pfx-tag').first();
    await expect(tag).toHaveText('Piel real');
    await expect(tag).toHaveCSS('color', 'rgb(249, 247, 242)');
    await expect(page.locator('.pfx-hero h1 span').first()).toHaveCSS('text-transform', 'uppercase');
    const out = await page.evaluate(() => [...document.querySelectorAll('.pfx-tag span,.pfx-hero h1 span,.pfx h2')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > window.innerWidth + 1); }).map((e) => e.textContent));
    expect(out).toEqual([]);
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await expect(tag).toHaveText('Real skin');
    expect(errs).toEqual([]);
  });
}

test('un tag puede ir en otro lugar en el teléfono sin moverse en la computadora', async ({ page, context }) => {
  expect(readHero({ tags: [{ es: 'x', x: 10, y: 20, p: { x: 900, y: 30 } }] }).tags[0]).toMatchObject({ x: 10, y: 20, p: { x: 100, y: 30 } });
  const t = { ...hero.tags[0], x: 50, y: 10, p: { x: 50, y: 60 } };
  await fake(context, { portfolio_settings: [{ ...DATA.portfolio_settings[0], sections: [{ type: 'hero', items: [{ ...hero, tags: [t] }] }] }] });
  for (const [width, at] of [[390, 0.6], [1280, 0.1]] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/?lang=es');
    await expect(page.locator('.pfx-tag')).toBeVisible();
    const y = await page.evaluate(() => { const s = document.querySelector('.pfx-shelf')!.getBoundingClientRect(); const r = document.querySelector('.pfx-tag')!.getBoundingClientRect(); return (r.top + r.height / 2 - s.top) / s.height; });
    expect(Math.abs(y - at)).toBeLessThan(0.02);
  }
});

test('en el editor se agrega un tag, se escribe, cambia de color y se arrastra', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fake(context, DATA);
  const errs = watch(page);
  await page.goto('/centro/portafolio');
  const tags = page.locator('.he-stage .pfx-tag');
  await expect(tags).toHaveCount(2);
  await page.getByRole('button', { name: '+ Flechita derecha' }).click();
  const panel = page.locator('.he-panel');
  await panel.getByLabel('Español').fill('Lo que quiera');
  await expect(tags.last()).toHaveText('Lo que quiera');
  await panel.getByRole('button', { name: 'Color', exact: true }).click();
  await panel.getByRole('button', { name: 'Color #C8E66E' }).click();
  await expect(tags.last().locator('span')).toHaveCSS('background-color', 'rgb(200, 230, 110)');
  await page.waitForTimeout(900); // termina de subir hasta la portada
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/editor.png` });
  const a = (await tags.last().boundingBox())!;
  const ring = (await page.locator('.he-ring').boundingBox())!;
  expect(Math.abs(ring.y + ring.height / 2 - a.y - a.height / 2)).toBeLessThan(12);
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 90, a.y + a.height / 2 + 40, { steps: 5 });
  await page.mouse.up();
  const b = (await tags.last().boundingBox())!;
  expect(Math.round(b.x - a.x)).toBeGreaterThan(60);
  expect(Math.round(b.y - a.y)).toBeGreaterThan(25);
  await panel.getByRole('button', { name: 'Quitar' }).click();
  await expect(tags).toHaveCount(2);
  await page.getByRole('group', { name: 'Elementos de la portada' }).getByRole('button', { name: 'Nombre' }).click();
  await panel.getByRole('button', { name: 'Letra Recta' }).click();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/editor2.png` });
  await expect(page.locator('.he-stage h1 span').first()).toHaveCSS('text-transform', 'none');
  expect(errs).toEqual([]);
});
