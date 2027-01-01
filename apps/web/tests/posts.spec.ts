import { expect, test } from '@playwright/test';
import { sideOf } from '../src/lib/scriptSections';
import { fake, watch, type Cloud, type Tables } from './fake';

const side = (post: string, car: string[], style = '') => `GUION\nHoy te cuento algo de cómo hago mis videos, con calma y sin prisa.\n\nPOST\n${post}\nCaption: Texto del post\n\nCARRUSEL\n${style ? `Estilo: ${style}\n` : ''}${car.join('\n\n')}\nCaption: Texto del carrusel`;
const T = ['Derechos de uso: lo que nadie te explica', 'Cómo grabo un video UGC con solo mi celular', 'Mi semana creando UGC'];
const BODIES = [
  side('«¿Hasta cuándo lo van a usar?» Pregunta chiquita. Respuesta grande.', ['Mensajes para copiar antes de decir que sí', '«¡Me encanta la idea! ¿Dónde van a usar el video?»', '«¿Es solo para sus redes, o también para anuncios?»', '«¿Por cuánto tiempo? Así les paso el precio completo.»', 'Guárdalo para tu primera marca.'], 'Food truck'),
  side('Lo que no se ve en el video: todo lo que eché para el lado.', ['Tu casa ya tiene sets.', 'El baño: buen espejo y perfecto para skincare. Ojo con el eco.', 'Una pared blanca: para hablar. Nada distrae.', 'La mesa junto a la ventana: para las manos y los productos de cerca.', '¿Cuál es tu rincón? Cuéntame.'], 'Recortes'),
  side('Mi calendario tiene una vida más organizada que yo.', ['Para que una mala semana no te tumbe el plan', 'Ten un video guardado. Uno. Para el día que no puedas grabar.', 'Decide lo mínimo. Un video también es una buena semana.', '¿Qué día se te complica siempre?'])
];
const data = (): Tables => ({
  studio_pieces: [...T.map((title, i) => ({ id: `p${i}`, title, hook: null, status: 'script', series_id: null, archived_at: null, project_name: null, final_asset_id: null, script: null })), { id: 'p9', title: 'Sin guion', hook: null, status: 'edit', series_id: null, archived_at: null, project_name: null, final_asset_id: null, script: null }],
  scripts: T.map((title, i) => ({ id: `s${i}`, title, hook: 'Algo que nadie te dice.', body: BODIES[i], cta: null, language: 'es', created_at: '2026-12-20T10:00:00Z', updated_at: '2026-12-20T10:00:00Z' })),
  calendar_items: [{ id: 'c1', title: `Publicar: Post · ${T[1]}`, starts_at: '2027-01-02T17:00:00Z', done: false }, { id: 'c2', title: `Publicar: Carrusel · ${T[1]}`, starts_at: '2027-01-03T17:00:00Z', done: false }],
  resources: []
});
type P = { car?: string; ok?: { post?: boolean; carousel?: boolean }; src: { side?: { carousel: string[] } } };
const pack = (cloud: Cloud, id: string) => JSON.parse([...cloud].find(([k]) => k.endsWith(`paquetes/${id}.json`))![1].body.toString()) as P;

test('«Estilo:» escoge la plantilla y no sale como texto', () => {
  expect([sideOf(BODIES[0])!.look, sideOf(BODIES[1])!.look, sideOf(BODIES[2])!.look]).toEqual(['truck', 'recortes', undefined]);
  expect(sideOf(side('Uno', ['Portada', 'Una idea', 'Cierre'], 'Rosa pop'))!.look).toBe('pop');
  expect(sideOf(BODIES[0])!.carousel).toHaveLength(5);
  expect(sideOf(BODIES[0])!.carousel[0]).toBe('Mensajes para copiar antes de decir que sí');
});

for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 900]] as const) {
  test(`posts y carruseles: se ve, se aprueba y se pide un cambio (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    const cloud: Cloud = new Map();
    const tables = data();
    await fake(context, tables, cloud);
    const errs = watch(page);
    const fits = async () => expect(await page.evaluate(() => [...document.querySelectorAll('.po *,.po-verdict *,.po-post *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && !e.closest('.cs-vers,.cs-view') && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.className || e.textContent))).toEqual([]);
    const shot = async (n: string) => { if (process.env.SHOT) { await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.SHOT}/po-${n}-${width}.png`, fullPage: true }); } };
    await page.goto('/centro/reutilizar');
    await expect(page.getByRole('heading', { name: 'Por revisar (3)' })).toBeVisible({ timeout: 30_000 });
    // Primero lo que sale antes.
    await expect(page.locator('.po-card').first()).toContainText(T[1]);
    await expect(page.locator('.po-card').first()).toContainText('sábado, 2 de enero');
    expect([pack(cloud, 'p0').car, pack(cloud, 'p1').car]).toEqual(['truck', 'recortes']);
    await fits();
    await shot('lista');

    await page.locator('.po-card', { hasText: T[0] }).click();
    await expect(page.getByRole('group', { name: 'Versiones de Carrusel' }).getByRole('button', { name: 'Food truck' })).toHaveAttribute('aria-pressed', 'true');
    // Lo demás queda guardado aparte.
    await expect(page.getByRole('heading', { name: 'Portada del reel' })).toHaveCount(0);
    await fits();
    await shot('detalle');
    if (process.env.SHOT && width === 1280) await page.locator('.po-post canvas').screenshot({ path: `${process.env.SHOT}/truck-post.png` });
    if (process.env.SHOT && width === 390) { await page.locator('.cs-main').first().scrollIntoViewIfNeeded(); await page.waitForTimeout(1200); await page.screenshot({ path: `${process.env.SHOT}/car-390.png` }); }
    if (process.env.SHOT && width === 1280) for (let i = 0; i < 5; i++) { await page.waitForTimeout(1300); await page.locator('.cs-frame').first().screenshot({ path: `${process.env.SHOT}/truck-${i}.png` }); if (i < 4) await page.getByRole('button', { name: 'Diapositiva siguiente' }).click(); }
    await page.getByRole('button', { name: 'Aprobar el post' }).click();
    await expect.poll(() => pack(cloud, 'p0').ok?.post).toBe(true);
    await page.getByRole('button', { name: 'Aprobar el carrusel' }).click();
    await expect.poll(() => pack(cloud, 'p0').ok?.carousel).toBe(true);
    await page.getByRole('button', { name: '‹ Todos' }).click();
    await expect(page.getByRole('heading', { name: 'Aprobados (1)' })).toBeVisible();

    await page.locator('.po-card', { hasText: T[1] }).click();
    if (process.env.SHOT && width === 1280) for (let i = 0; i < 5; i++) { await page.waitForTimeout(1300); await page.locator('.cs-frame').first().screenshot({ path: `${process.env.SHOT}/rec-${i}.png` }); if (i < 4) await page.getByRole('button', { name: 'Diapositiva siguiente' }).click(); }
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/resources')) tables.resources.push({ id: 'r1', ...r.postDataJSON() }); });
    await page.getByRole('button', { name: 'Pedir un cambio' }).nth(1).click();
    await page.getByLabel(/Qué le cambio al carrusel/).fill('Hazlo más corto');
    await page.getByRole('button', { name: 'Enviar al agente' }).click();
    await expect(page.getByText('Cambio pedido.')).toBeVisible();
    expect(tables.resources[0]).toMatchObject({ title: T[1], body: 'Carrusel: Hazlo más corto', tags: ['cambio-post'] });
    await fits();
    await page.getByText('Lo demás de este video').click();
    await expect(page.getByRole('heading', { name: 'Portada del reel' })).toBeVisible();
    await fits();
    await page.getByRole('button', { name: '‹ Todos' }).click();
    await expect(page.getByRole('heading', { name: 'Con cambio pedido (1)' })).toBeVisible();

    // El agente cambia el texto: el diseño se arma otra vez y hay que volver a mirarlo.
    tables.scripts[0].body = BODIES[0].replace('Guárdalo para tu primera marca.', 'Guárdalo para tu primer sí.');
    await page.reload();
    await expect.poll(() => pack(cloud, 'p0').src.side?.carousel.at(-1), { timeout: 30_000 }).toBe('Guárdalo para tu primer sí.');
    expect(pack(cloud, 'p0').ok).toBeUndefined();
    expect(errs).toEqual([]);
  });
}
