import { expect, test, type Page } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { dayName, followDays, kindOf, merge, moveCell, newBoard, patchCell, searchWords, toCell, type Board } from '../src/lib/tomas';
import type { Take } from '../src/lib/record';
import { fake, watch, type Cloud, type Tables } from './fake';

const TOMAS = (l: string[]) => ['GUION', 'Hola.', '', 'TOMAS', ...l.map((x, i) => `${i + 1}. ${x}`), '', 'EDICIÓN', 'Unos 45 segundos.'].join('\n');
const PIECES: [string, string, string[]][] = [
  ['p1', 'Mi gel, paso a paso', ['(3 s) A cámara, muy cerca, con el envase en la mano: el hook.', '(5 s) Mano y envase con luz de ventana: aprietas y sale el gel.', '(6 s) La textura entre dos dedos, bien de cerca.', '(10 s) Frente al espejo, te lo pones mientras hablas.', 'Animación «App 2», con tu voz encima.']],
  ['p2', 'No necesitas muchos seguidores para hacer UGC', ['(5 s) Abierta, sin corte: entras caminando y te sientas.', '(4 s) Tu dedo bajando por la lista de trabajos.', '(4 s) Tus manos montando el trípode.']]
];
const DATA = (): Tables => {
  const at = new Date();
  at.setHours(10, 0, 0, 0);
  return {
    studio_pieces: PIECES.map(([id, title], i) => ({ id, title, series_id: null, hook: 'Gancho', status: 'script', sort_order: i })),
    scripts: PIECES.map(([id, title, l]) => ({ id: `s-${id}`, idea_id: null, title, hook: 'Gancho', body: TOMAS(l), cta: null, language: 'es', teleprompter_wpm: 130 })),
    calendar_items: PIECES.map(([id, title], i) => ({ id: `c${i}`, piece_id: id, title, kind: 'shoot', done: false, starts_at: at.toISOString() }))
  };
};
const DIR = 'public/colecciones';
const PICS = readdirSync(DIR).filter((f) => f.endsWith('.webp') && !/^(web|reel)-/.test(f)).map((f) => `${DIR}/${f}`);
const shot = async (p: Page, n: string, full = false) => { if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/${n}.png`, fullPage: full }); };
const saved = (cloud: Cloud) => JSON.parse([...cloud].find(([k]) => k.endsWith('tableros/tableros.json'))?.[1].body.toString() ?? '[]') as Board[];
const photosIn = (cloud: Cloud) => [...cloud.keys()].filter((k) => /tableros\/.+\.(jpg|webp|png)$/.test(k)).length;

test('las tomas se leen, se clasifican y se buscan bien', () => {
  expect(toCell('(4 s) Tu mano saca la caja.')).toMatchObject({ time: '4 s', text: 'Tu mano saca la caja.' });
  expect(toCell('Textura')).not.toHaveProperty('time');
  const kinds: [string, string][] = [['A cámara, muy cerca, con el envase en la mano: el hook.', 'camara'], ['Un parche en el dedo: muévelo despacio frente a la ventana.', 'manos'], ['Muy cerca: giras la cara y el parche brilla.', 'camara'], ['Tu dedo bajando por la lista de trabajos.', 'pantalla'], ['Tu mano pega una estrella amarilla en el teléfono.', 'manos'], ['Tu calendario en la app.', 'pantalla'], ['La calle de noche.', 'otras']];
  for (const [t, k] of kinds) expect(kindOf(t), t).toBe(k);
  expect(searchWords('La textura entre dos dedos, bien de cerca.', 'Mi gel')).toBe('skincare texture close up aesthetic');
  expect(searchWords('', '')).toBe('ugc creator aesthetic');
});
test('entre dos dispositivos gana lo último de cada tablero y lo borrado no vuelve', () => {
  const a = { ...newBoard('Uno'), id: 'a', at: 5 };
  const b = { ...newBoard('Dos'), id: 'b', at: 5 };
  const out = merge([{ ...a, name: 'Uno nuevo', at: 9 }, b], [a, { ...b, gone: true, at: 7 }]);
  expect(out.find((x) => x.id === 'a')?.name).toBe('Uno nuevo');
  expect(out.find((x) => x.id === 'b')?.gone).toBe(true);
  const c = newBoard('x', [{ id: 'r1', title: 'A', cells: [{ id: 'c1', text: 'uno' }] }, { id: 'r2', title: 'B', cells: [] }]);
  expect(moveCell(c, 'c1', 'r2').rows.map((r) => r.cells.length)).toEqual([0, 1]);
  expect(moveCell(c, 'c1', 'nada')).toBe(c);
  expect(patchCell(c, 'c1', { done: true }).rows[0].cells[0].done).toBe(true);
});

for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 393, 852], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`armar el tablero de hoy, poner fotos, marcar y hacer otro video (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    const cloud = await fake(context, DATA());
    const errs = watch(page);
    await page.goto('/centro/tablero');
    await expect(page.getByText('2 videos con 7 tomas')).toBeVisible();
    await page.getByRole('button', { name: 'Armar este tablero' }).click();
    await expect(page.locator('.tb-cell')).toHaveCount(7);
    await expect(page.getByText('Animación')).toHaveCount(0);
    await shot(page, `vacio-${width}`);
    // Foto para una toma.
    await page.getByRole('button', { name: /^Abrir La textura/ }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('link', { name: 'Pinterest' })).toHaveAttribute('href', /pinterest\.com\/search\/pins\/\?q=skincare%20texture/);
    await sheet.locator('input[type=file]').setInputFiles(PICS[0]);
    await expect(sheet.locator('.tb-big img')).toBeVisible();
    await page.waitForTimeout(300);
    await shot(page, `toma-${width}`);
    await sheet.getByRole('button', { name: 'Listo' }).click();
    await expect(page.locator('.tb-cell img')).toHaveCount(1);
    // Varias de una vez.
    await page.getByLabel(/^Agregar fotos a Mi gel/).setInputFiles(PICS.slice(1, 4));
    await expect(page.locator('.tb-cell')).toHaveCount(10);
    await expect(page.locator('.tb-cell img')).toHaveCount(4);
    await page.getByRole('button', { name: /^Ya grabé: A cámara/ }).click();
    await expect(page.getByText('1 grabada de 10')).toBeVisible();
    await expect.poll(() => photosIn(cloud)).toBe(4);
    await expect.poll(() => saved(cloud)[0].rows[0].cells[0].done).toBe(true);
    await page.waitForTimeout(500);
    await shot(page, `lleno-${width}`, true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: 'Por tipo de toma' }).click();
    await expect(page.getByRole('heading', { name: 'Manos y producto' })).toBeVisible();
    await page.getByRole('button', { name: 'Por video' }).click();
    // Otro video con dos de esas fotos.
    await page.getByRole('button', { name: 'Hacer otro video' }).click();
    await page.getByRole('button', { name: /^Elegir La textura/ }).click();
    await page.getByRole('button', { name: 'Elegir Foto 5' }).click();
    await shot(page, `elegir-${width}`);
    await page.getByRole('button', { name: 'Seguir con 2 fotos' }).click();
    await page.getByRole('dialog').getByRole('textbox').fill('mi gel');
    await page.waitForTimeout(300);
    await shot(page, `hacer-${width}`);
    await page.getByRole('button', { name: 'Crear guion y tablero' }).click();
    await expect(page.locator('.tb-cell img')).toHaveCount(2);
    await expect.poll(() => saved(cloud).length).toBe(2);
    // La foto compartida se sube una sola vez.
    expect(photosIn(cloud)).toBe(4);
    expect(errs).toEqual([]);
  });
}

test('lo que arma en el iPhone sale en el iPad, y las fotos se ven al grabar', async ({ browser }) => {
  const cloud: Cloud = new Map();
  const dev = async (width: number) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: 'es', serviceWorkers: 'block' });
    await fake(ctx, DATA(), cloud);
    const p = await ctx.newPage();
    return { p, errs: watch(p) };
  };
  const a = await dev(393);
  await a.p.goto('/centro/tablero');
  await a.p.getByRole('button', { name: 'Armar este tablero' }).click();
  await a.p.getByRole('button', { name: /^Abrir La textura/ }).click();
  await a.p.getByRole('dialog').locator('input[type=file]').setInputFiles(PICS[0]);
  await expect.poll(() => photosIn(cloud)).toBe(1);
  const b = await dev(820);
  await b.p.goto('/centro/tablero');
  await expect(b.p.locator('.tb-cell img')).toHaveCount(1);
  await b.p.goto('/centro/sesion?ids=p1');
  await b.p.getByRole('button', { name: 'Empezar', exact: true }).click();
  await expect(b.p.locator('.tb-strip img')).toHaveCount(1);
  await b.p.locator('.tb-strip').scrollIntoViewIfNeeded();
  await shot(b.p, 'grabar');
  // Borrar en uno lo borra en el otro.
  a.p.on('dialog', (d) => void d.accept());
  await a.p.getByRole('dialog').getByRole('button', { name: 'Listo' }).click();
  await a.p.getByRole('button', { name: 'Borrar tablero' }).click();
  await expect.poll(() => saved(cloud)[0].gone).toBe(true);
  await b.p.goto('/centro/tablero');
  await expect(b.p.getByRole('button', { name: 'Armar este tablero' })).toBeVisible();
  await expect(b.p.locator('.tb-cell')).toHaveCount(0);
  expect([...a.errs, ...b.errs]).toEqual([]);
});

test('sin internet se guarda en el teléfono y se sube después', async ({ page, context }) => {
  const cloud = await fake(context, DATA());
  await page.goto('/centro/tablero');
  await page.getByRole('button', { name: 'Armar este tablero' }).click();
  await expect.poll(() => saved(cloud).length).toBe(1);
  await context.setOffline(true);
  await context.route('**/storage/**', (r) => r.abort());
  await page.getByRole('button', { name: /^Ya grabé: A cámara/ }).click();
  await expect(page.getByText('Falta subir')).toBeVisible();
  await context.unroute('**/storage/**');
  await context.setOffline(false);
  await expect.poll(() => saved(cloud)[0].rows[0].cells[0].done).toBe(true);
  await expect(page.getByText('Falta subir')).toHaveCount(0);
});

const take = (id: string, day: string | null) => ({ id, title: id, day, script: { body: TOMAS(['Uno.', 'Dos.']) } }) as unknown as Take;
const row = (id: string, img?: string) => ({ id: `r-${id}`, title: id, piece: id, cells: [{ id: `c-${id}`, text: 'Uno.', ...(img ? { img } : {}) }] });
test('los tableros siguen al día de grabar', () => {
  const A = '2026-12-26', B = '2027-01-06', C = '2027-01-09';
  const old = { ...newBoard(dayName(A), [row('p1', 'f.jpg'), row('p2')], A), id: 'x' };
  // Nada cambió, o ya no tiene día.
  expect(followDays([old], [take('p1', A), take('p2', null)])).toEqual([]);
  // Todo el día junto: el mismo tablero, y si le puso nombre se respeta.
  expect(followDays([old], [take('p1', B), take('p2', B)])).toEqual([{ ...old, day: B, name: dayName(B) }]);
  expect(followDays([{ ...old, name: 'Mío' }], [take('p1', B), take('p2', B)])[0].name).toBe('Mío');
  // Repartido en dos días: cada video con sus fotos, más lo que ya se grababa ese día.
  const out = followDays([old], [take('p1', B), take('p3', B), take('p2', C)]);
  expect(out.find((b) => b.id === 'x')?.gone).toBe(true);
  expect(out.find((b) => b.day === B && !b.gone)?.rows.map((r) => r.piece)).toEqual(['p1', 'p3']);
  expect(out.find((b) => b.day === B && !b.gone)?.rows[0].cells[0].img).toBe('f.jpg');
  expect(out.find((b) => b.day === C)?.rows.map((r) => r.piece)).toEqual(['p2']);
  // Ya había armado el del día nuevo: no se repite el video y la foto no se pierde.
  const ready = { ...newBoard(dayName(B), [{ ...row('p1'), cells: [{ id: 'n1', text: 'Uno.' }, { id: 'n2', text: 'Dos.' }] }], B), id: 'y' };
  const joined = followDays([old, ready], [take('p1', B), take('p2', A)]);
  expect(joined.find((b) => b.id === 'y')?.rows).toHaveLength(1);
  expect(joined.find((b) => b.id === 'y')?.rows[0].cells.map((c) => c.img ?? c.text)).toEqual(['Dos.', 'f.jpg']);
  expect(joined.find((b) => b.id === 'x')?.rows.map((r) => r.piece)).toEqual(['p2']);
  // Dos días que se intercambian un video: ninguno pierde nada.
  const two = followDays([{ ...old, rows: [row('p1', 'f.jpg'), row('p4')] }, { ...ready, rows: [row('p2', 'g.jpg'), row('p3')] }], [take('p1', B), take('p4', A), take('p2', A), take('p3', B)]);
  expect(two.find((b) => b.id === 'x')?.rows.map((r) => r.piece)).toEqual(['p4', 'p2']);
  expect(two.find((b) => b.id === 'y')?.rows.map((r) => r.piece)).toEqual(['p3', 'p1']);
  // Repetirlo no cambia nada, y los tableros sin fecha no se tocan.
  const end = merge([old], out.map((b) => ({ ...b, at: b.at + 9e12 })));
  expect(followDays(end, [take('p1', B), take('p3', B), take('p2', C)])).toEqual([]);
  expect(followDays([{ ...old, day: undefined }], [take('p1', B)])).toEqual([]);
});
for (const [name, width] of [['iPhone', 393], ['iPad', 820], ['computadora', 1280]] as const) test(`al cambiar la fecha, el tablero se mueve con sus fotos (${name})`, async ({ browser }) => {
  const cloud: Cloud = new Map();
  const open = async (db: Tables) => {
    const ctx = await browser.newContext({ viewport: { width, height: 1000 }, locale: 'es', serviceWorkers: 'block' });
    await fake(ctx, db, cloud);
    const p = await ctx.newPage();
    const errs = watch(p);
    await p.goto('/centro/tablero');
    return { p, errs };
  };
  const a = await open(DATA());
  await a.p.getByRole('button', { name: 'Armar este tablero' }).click();
  await a.p.getByRole('button', { name: /^Abrir La textura/ }).click();
  await a.p.getByRole('dialog').locator('input[type=file]').setInputFiles(PICS[0]);
  await expect.poll(() => photosIn(cloud)).toBe(1);
  await expect.poll(() => saved(cloud)[0]?.rows[0].cells.some((c) => c.img)).toBe(true);
  await shot(a.p, `antes-${width}`);
  const later = DATA();
  later.calendar_items.forEach((c, i) => { const d = new Date(); d.setDate(d.getDate() + (i ? 14 : 11)); d.setHours(10, 0, 0, 0); c.starts_at = d.toISOString(); });
  const b = await open(later);
  await expect(b.p.getByText('ya están en su fecha nueva')).toBeVisible();
  await expect(b.p.locator('.tb-cell')).toHaveCount(4);
  await expect(b.p.locator('.tb-cell img')).toHaveCount(1);
  await expect(b.p.locator('.tb-boards button')).toHaveCount(3);
  await expect(b.p.locator('.tb-boards button').first()).toHaveAttribute('aria-pressed', 'true');
  await expect(b.p.getByRole('button', { name: 'Armar este tablero' })).toHaveCount(0);
  await expect.poll(() => saved(cloud).filter((x) => !x.gone).length).toBe(2);
  await shot(b.p, `despues-${width}`);
  await b.p.reload();
  await expect(b.p.locator('.tb-cell img')).toHaveCount(1);
  await b.p.waitForTimeout(1200);
  await expect(b.p.getByText('ya están en su fecha nueva')).toHaveCount(0);
  expect([...a.errs, ...b.errs]).toEqual([]);
});
