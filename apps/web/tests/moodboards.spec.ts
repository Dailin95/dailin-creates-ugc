import { expect, test } from '@playwright/test';
import { applyDrop, daysOf, newBoard, type Board } from '../src/lib/tomas';
import type { Take } from '../src/lib/record';
import { fake, watch, type Cloud, type Tables } from './fake';

const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkk+E/HgAFhAKAjM1mJgAAAABJRU5ErkJggg==';
const D = '2030-01-05';
const body = 'GUION\nHola.\n\nTOMAS\n1. (3 s) Las cajas.\n2. (2 s) La cinta.\nLetras: «uno» · «dos»\nVa primero: no abras nada.\n\nEDICIÓN\nCorta.';
const cells = [{ id: 'c1', text: 'Las cajas.', time: '3 s', img: 'mb-a.png' }, { id: 'c2', text: 'La cinta.', time: '2 s' }];
const day = (): Board => ({ id: `dia-${D}`, name: 'Sábado, 5 de enero', day: D, at: 1, rows: [{ id: 'r1', title: 'Unboxing', piece: 'p1', cells }, { id: 'r2', title: 'Historia de color', cells: [{ id: 'c3', text: 'Mi mesa.', img: 'mb-b.png' }] }] });
const album = (): Board => ({ id: 'mis', name: 'Mis mood boards', at: 1, rows: [{ id: 'a', title: 'Detrás de la sesión', cells: [{ id: 'x1', text: '', img: 'mb-a.png' }, { id: 'x2', text: '', img: 'mb-b.png' }] }] });
const old = (img?: string): Board => ({ ...newBoard('Viejo', [{ id: 'o', title: 'Viejo', piece: 'z', cells: [{ id: 'o1', text: 'Algo.', ...(img ? { img } : {}) }] }], '2029-12-26'), id: 'viejo', at: 1 });

test('con tomas numeradas, las letras y los avisos no cuentan', () => {
  expect(daysOf([{ id: 'p1', title: 'x', day: D, script: { body } } as unknown as Take])[0].shots).toBe(2);
  expect(daysOf([{ id: 'p1', title: 'x', day: D, script: { body: 'TOMAS\nUna.\nOtra.' } } as unknown as Take])[0].shots).toBe(2);
});
test('lo que llega armado se une sin tocar lo de ella', () => {
  const d = { boards: [day(), album()], retire: ['2029-12-26'] };
  expect(applyDrop([], d).map((b) => b.id)).toEqual([`dia-${D}`, 'mis']);
  // Ya lo había armado: su foto, su marca y su toma propia se quedan; lo demás se llena.
  const mine: Board = { id: 'm', name: 'Mío', day: D, at: 5, rows: [{ id: 'q', title: 'Unboxing', piece: 'p1', cells: [{ id: 'n1', text: 'Las cajas.', done: true }, { id: 'n2', text: 'La cinta.', img: 'suya.jpg' }, { id: 'n3', text: 'Letras: «uno»' }, { id: 'n4', text: 'La mía.' }] }] };
  const [out] = applyDrop([mine], d);
  expect(out).toMatchObject({ id: 'm', name: 'Mío' });
  expect(out.rows.map((r) => r.title)).toEqual(['Unboxing', 'Historia de color']);
  expect(out.rows[0].cells).toEqual([{ id: 'n1', text: 'Las cajas.', done: true, img: 'mb-a.png' }, { id: 'n2', text: 'La cinta.', img: 'suya.jpg' }, { id: 'n4', text: 'La mía.' }]);
  // Repetirlo no duplica nada.
  expect(applyDrop([out], d)[0]).toEqual(out);
  // Los viejos se quitan solo si están vacíos, y lo que ella borró no vuelve.
  expect(applyDrop([old()], d).find((b) => b.id === 'viejo')?.gone).toBe(true);
  expect(applyDrop([old('f.jpg')], d).some((b) => b.id === 'viejo')).toBe(false);
  expect(applyDrop([{ ...album(), gone: true }], d).some((b) => b.id === 'mis')).toBe(false);
});

const DATA = (): Tables => ({
  studio_pieces: [{ id: 'p1', title: 'Unboxing', series_id: null, hook: null, status: 'shoot', sort_order: 1 }],
  scripts: [{ id: 's1', idea_id: null, title: 'Unboxing', hook: null, body, cta: null, language: 'es', teleprompter_wpm: 130 }],
  calendar_items: [{ id: 'k', piece_id: 'p1', title: 'Grabar', kind: 'shoot', done: false, starts_at: `${D}T15:00:00Z` }],
  shot_drops: [{ id: 'd1', boards: [day(), album()], retire: ['2029-12-26'], pics: { 'mb-a.png': px, 'mb-b.png': px } }]
});
for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 393, 852], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`los mood boards llegan solos al tablero (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    const cloud: Cloud = new Map([['00000000-0000-0000-0000-000000000001/tableros/tableros.json', { body: Buffer.from(JSON.stringify([old()])), at: new Date().toISOString() }]]);
    const db = DATA();
    await fake(context, db, cloud);
    const errs = watch(page);
    const gone = page.waitForRequest((q) => q.method() === 'DELETE' && q.url().includes('shot_drops'));
    await page.goto('/centro/tablero');
    await expect(page.getByText('Tus mood boards ya están en el tablero.')).toBeVisible();
    expect((await gone).url()).toContain('id=eq.d1');
    db.shot_drops = [];
    await expect(page.getByText('0 grabadas de 3 · 2 con foto')).toBeVisible();
    await expect(page.locator('.tb-cell img')).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Armar este tablero' })).toHaveCount(0);
    await expect(page.locator('.tb-boards button')).toHaveText(['Sábado, 5 de enero', 'Mis mood boards', '+ Nuevo']);
    expect([...cloud.keys()].filter((k) => k.endsWith('.png'))).toHaveLength(2);
    // El álbum es para mirar: cuenta fotos y no pide marcar nada.
    await page.getByRole('button', { name: 'Mis mood boards' }).click();
    await expect(page.locator('.tb-count')).toHaveText('2 fotos');
    await expect(page.locator('.tb-ok')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.reload();
    await expect(page.locator('.tb-cell img')).toHaveCount(2);
    expect(errs).toEqual([]);
  });
}
test('si se corta al traerlos, la fila no se borra y avisa', async ({ page, context }) => {
  await fake(context, DATA());
  await context.route('**/tableros/mb-b.png', (r) => r.abort());
  let deleted = false;
  page.on('request', (q) => { deleted ||= q.method() === 'DELETE' && q.url().includes('shot_drops'); });
  await page.goto('/centro/tablero');
  await expect(page.getByText('No pude traer todos tus mood boards')).toBeVisible();
  expect(deleted).toBe(false);
});
