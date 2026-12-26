import { expect, test, type Page } from '@playwright/test';
import { groupOf } from '../src/lib/scriptGroups';
import { fake, watch, type Tables } from './fake';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(10, 0, 0, 0); return d.toISOString(); };
const NAMES = ['Mi rutina de noche en tres pasos', 'La app que uso para planear mi semana', 'Lo que nadie te dice de empezar', 'Mi luz favorita para grabar en casa', 'Probé esta crema una semana', 'Cómo organizo mis tomas', 'Mi rincón para grabar', 'Un gancho, tres versiones', 'Así edito desde el teléfono'];
const BODY = `GUION\n${'Te cuento algo que me pasó esta semana y que no esperaba. '.repeat(30)}\n\nTOMAS\n1. A cámara: el hook.\n2. Tus manos con el producto.\n\nEDICIÓN\nCortes limpios.\n\nPOST\nUna frase corta.\nCaption: Hola`;
const status = (i: number) => (i < 9 ? 'script' : i < 11 ? 'script' : i < 13 ? 'ready' : 'idea');
const title = (i: number) => (i < 9 ? NAMES[i] : i < 11 ? `Idea suelta ${i}` : i < 13 ? `Ya grabado ${i}` : `Marca ${i}`);
const DATA = (): Tables => ({
  scripts: Array.from({ length: 15 }, (_, i) => ({ id: id(i + 1), title: title(i), hook: `Gancho del video ${i}`, body: BODY, cta: 'Caption del reel', language: i === 1 ? 'en' : 'es' })),
  studio_pieces: [
    ...Array.from({ length: 15 }, (_, i) => ({ id: id(i + 101), title: title(i), hook: `Gancho del video ${i}`, script_id: id(i + 1), status: status(i), on_hold: i > 12, archived_at: null, series_id: null, format: 'UGC', sort_order: i, updated_at: day(-1), created_at: day(-1), hooks_alt: null }))
  ],
  calendar_items: Array.from({ length: 9 }, (_, i) => ({ id: id(i + 201), piece_id: id(i + 101), kind: 'shoot', done: false, title: title(i), starts_at: day(20 - i) }))
});
const shot = async (p: Page, n: string) => { if (process.env.SHOT) { await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.SHOT}/${n}.png` }); } };
/** Cuántas pantallas hay que bajar. */
const tall = (p: Page) => p.evaluate(() => document.documentElement.scrollHeight / innerHeight);
const fits = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('cada guion cae en su grupo', () => {
  const p = { id: 'a', hold: false, status: 'script', day: day(1) };
  expect(groupOf(p)).toBe('grabar');
  expect(groupOf({ ...p, day: null })).toBe('sin');
  expect(groupOf({ ...p, status: 'ready' })).toBe('hechos');
  expect(groupOf({ ...p, hold: true })).toBe('marcas');
  expect(groupOf()).toBe('sin');
});
for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 393, 852], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`Ideas y guiones caben sin bajar tanto (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA());
    const errs = watch(page);
    await page.goto('/centro/guiones');
    // El aviso de «todo preparado» no es de esta prueba.
    await page.addStyleTag({ content: '.pk-ready{display:none!important}' });
    const rows = page.locator('.pg-row');
    const size = width < 700 ? 5 : 8;
    await expect(rows).toHaveCount(size);
    await expect(rows.first()).toContainText('Así edito desde el teléfono');
    await expect(rows.first()).toContainText('Grabas el');
    await shot(page, `guiones-${width}`);
    await fits(page);
    if (height > 700) expect(await tall(page)).toBeLessThan(1.35);
    await page.getByRole('button', { name: 'Siguientes' }).click();
    await expect(rows).toHaveCount(9 - size);
    await page.getByRole('button', { name: /^De marcas/ }).click();
    await expect(rows).toHaveCount(2);
    // Buscar mira en todos los grupos.
    await page.getByLabel('Buscar guiones').fill('Ya grabado');
    await expect(rows).toHaveCount(2);
    await page.getByLabel('Buscar guiones').fill('');
    await page.getByRole('button', { name: /^Sin fecha/ }).click();
    await rows.first().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Idea suelta 9');
    await shot(page, `guion-${width}`);
    if (height > 700) expect(await tall(page)).toBeLessThan(1.35);
    await page.getByRole('button', { name: 'Tomas', exact: true }).click();
    await expect(page.locator('.sc-one li')).toHaveCount(2);
    await fits(page);
    // Al volver sigues en el grupo donde estabas.
    await page.getByRole('button', { name: /Todos los guiones/ }).click();
    await expect(page.getByRole('button', { name: /^Sin fecha/ })).toHaveAttribute('aria-pressed', 'true');
    await rows.first().click();
    await page.goBack();
    await expect(rows).toHaveCount(2);
    await page.goto('/centro/ideas');
    await expect(rows.first()).toBeVisible();
    await shot(page, `ideas-${width}`);
    await fits(page);
    await page.getByRole('button', { name: 'Nueva idea', exact: true }).click();
    await expect(page.getByLabel('Idea', { exact: true })).toBeVisible();
    await page.goto('/centro/ganchos');
    await expect(rows).toHaveCount(size);
    await shot(page, `ganchos-${width}`);
    await fits(page);
    if (height > 700) expect(await tall(page)).toBeLessThan(1.6);
    await page.getByText('Hacer un guion con una fórmula').click();
    await expect(page.locator('.fx').first()).toBeVisible();
    expect(errs).toEqual([]);
  });
}
