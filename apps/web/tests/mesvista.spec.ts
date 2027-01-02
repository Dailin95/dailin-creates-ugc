import { expect, test, type Page } from '@playwright/test';
import { changesOf, plainNotes, reviewOf, setReview } from '../src/lib/revision';
import { isTrial, setTrial } from '../src/lib/planmes';
import { fake, watch, type Tables } from './fake';

const id = (n: number) => `eeeeeee${n}-0000-4000-8000-000000000000`;
const now = new Date();
const at = (day: number, h: number, by = 0) => new Date(now.getFullYear(), now.getMonth() + 1 + by, day, h).toISOString();
const post = (n: number, title: string, starts_at: string, x: Record<string, unknown> = {}) => ({ id: id(n), title: `Publicar: ${title}`, kind: 'post', starts_at, done: false, piece_id: null, campaign_id: null, account_id: null, notes: null, cover_path: null, video_url: null, caption: 'Texto de prueba', ...x });
const DATA = (): Tables => ({
  brand_notes: [],
  studio_pieces: [
    { id: id(8), title: 'Blowout en casa', format: 'Reel', cover_text: 'Volumen en el frente', hook: 'Un gancho de prueba', story: 'Una historia de prueba', status: 'script', notes: 'Falta: la hora', script_id: 's1', final_asset_id: null },
    { id: id(9), title: 'Perfume de noche', format: 'Single post 1080 × 1350', cover_text: 'After dark', hook: null, story: null, status: 'ready', notes: null, script_id: null, final_asset_id: null }
  ],
  scripts: [{ id: 's1', hook: 'Un gancho de prueba', body: 'GUION\nHola.\n\nTOMAS\n1. Pelo mojado\n2. Resultado\n\nCARRUSEL\nPrimera lámina\n\nSegunda lámina\n\nTercera lámina' }],
  calendar_items: [
    post(1, 'Blowout en casa', at(6, 12), { piece_id: id(8), notes: 'Nota mía' }),
    post(2, 'Carrusel · Blowout en casa', at(6, 19)),
    post(3, 'Perfume de noche', at(9, 12), { piece_id: id(9) }),
    post(4, 'Segundo ángulo', at(10, 19), { notes: 'Trial reel: sí' }),
    post(5, 'Cosa de una marca', at(11, 12), { campaign_id: 'c1' }),
    { ...post(6, 'x', at(7, 10)), title: 'Grabar: Blowout en casa', kind: 'shoot', piece_id: id(8) }
  ]
});
test('la respuesta se guarda en las notas sin tocar lo demás', () => {
  const a = setReview('Trial reel: sí\nNota mía', 'cambios', 'otro\n gancho');
  expect(a).toBe('Trial reel: sí\nNota mía\nCambios: otro gancho');
  expect([reviewOf({ notes: a, done: false }), changesOf(a), plainNotes(a), isTrial(a)]).toEqual(['cambios', 'otro gancho', 'Nota mía', true]);
  const b = setReview(a, 'ok');
  expect(b).toBe('Trial reel: sí\nNota mía\nRevisión: aprobado');
  expect(setTrial(b, false)).toBe('Nota mía\nRevisión: aprobado');
  expect(setReview(setTrial(b, false), 'por')).toBe('Nota mía');
  expect(setReview('Revisión: aprobado', 'por')).toBeNull();
});
const out = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.pm *')].filter((e) => !e.closest('.pm-weeks,.mr-list,.mr-slides')).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.className || e.textContent));
const low = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.pm button,.pm summary,.pm input,.pm select')].filter((e) => { const h = (e as HTMLElement).offsetHeight; return h > 0 && h < 44; }).map((e) => e.className || e.textContent));

for (const [device, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const)
  test(`vista del mes: calendario, perfil, pendientes y revisar (${device})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    const tables = DATA();
    await fake(context, tables);
    const errs = watch(page);
    const sent: Record<string, string>[] = [];
    page.on('request', (r) => {
      if (!/calendar_items|studio_pieces/.test(r.url()) || !['PATCH', 'POST'].includes(r.method())) return;
      const body = r.postDataJSON();
      sent.push(body);
      const row = tables.calendar_items.find((x) => r.url().includes(String(x.id)));
      if (row) Object.assign(row, body);
    });
    await page.goto('/centro/plan-del-mes');
    await page.getByRole('button', { name: 'Mes siguiente' }).click();
    await expect(page.locator('.mv-post')).toHaveCount(4);
    await expect(page.locator('.mv-post').first()).toContainText('Volumen en el frente');
    await expect(page.locator('.mv-post').nth(1)).toContainText('Primera lámina');
    const seg = async (n: string) => { if (width < 1080) await page.getByRole('button', { name: n, exact: true }).click(); };
    const fits = async (n: string) => { expect(await out(page), n).toEqual([]); expect(await low(page), n).toEqual([]); };
    await fits('calendario');
    await seg('Mi Instagram');
    // El trial y lo de la marca no salen en el perfil; lo más nuevo va primero.
    await expect(page.locator('.mv-feed button')).toHaveCount(3);
    await expect(page.locator('.mv-feed button').first()).toContainText('After dark');
    await fits('perfil');
    await seg('Pendientes');
    await expect(page.locator('.mv-todo')).toContainText('4 posts por revisar');
    await expect(page.locator('.mv-todo')).toContainText('Grabar 1 video');
    await expect(page.locator('.mv-todo')).toContainText('Falta: la hora');
    await fits('pendientes');

    await seg('Calendario');
    await page.getByRole('button', { name: 'Mover', exact: true }).click();
    await page.locator('.mv-post').nth(2).click();
    await page.getByRole('button', { name: /^Mover al .* 15$/ }).click();
    await expect.poll(() => sent.at(-1)?.starts_at).toBe(at(15, 12));
    await page.getByRole('button', { name: 'Volver a ponerlo' }).click();
    await expect.poll(() => sent.at(-1)?.starts_at).toBe(at(9, 12));
    await page.getByRole('button', { name: 'Listo', exact: true }).click();

    await page.locator('.mv-post').first().click();
    const one = page.locator('.mr-post');
    await expect(one).toContainText('Post 1 de 4');
    await expect(one).toContainText('después de publicarlo');
    await expect(one).toContainText('Un gancho de prueba');
    await one.getByText('Tomas (2)').click();
    await fits('revisar');
    await one.getByRole('button', { name: 'Aprobar' }).click();
    await expect.poll(() => sent.at(-1)?.notes).toBe('Nota mía\nRevisión: aprobado');
    await expect(one).toContainText('Post 2 de 4');
    await expect(one.locator('.mr-slides p')).toHaveCount(3);
    await one.getByRole('button', { name: 'Pedir cambios' }).click();
    await one.getByLabel('Qué quieres cambiar').fill('Otra portada');
    await fits('pedir cambios');
    await one.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect.poll(() => sent.at(-1)?.notes).toBe('Cambios: Otra portada');
    await expect(one).toContainText('Pediste: Otra portada');
    await one.getByRole('button', { name: 'Editar texto' }).click();
    await one.getByLabel('Texto del post').fill('Texto nuevo');
    await one.getByRole('button', { name: 'Guardar texto' }).click();
    await expect.poll(() => sent.at(-1)?.caption).toBe('Texto nuevo');
    await expect(one.getByRole('button', { name: 'Editar texto' })).toBeVisible(); // ya guardado: si no, pregunta si lo deja
    await page.getByRole('button', { name: /^Por revisar/ }).click();
    await expect(one).toContainText('Post 1 de 2');

    await page.getByRole('tab', { name: 'Vista' }).click();
    await page.getByRole('button', { name: '+ Agregar post' }).click();
    await page.getByLabel('De qué es').fill('Un post nuevo');
    await page.getByLabel('Tipo').selectOption('carrusel');
    await fits('agregar');
    await page.getByRole('button', { name: 'Agregar', exact: true }).click();
    await expect.poll(() => sent.at(-1)).toMatchObject({ title: 'Publicar: Un post nuevo', kind: 'post' });
    expect(sent.at(-2)).toMatchObject({ title: 'Un post nuevo', format: 'Carrusel', status: 'idea' });
    expect(errs).toEqual([]);
  });
test('en computadora un post se arrastra a otro día', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await fake(context, DATA());
  let body: Record<string, string> = {};
  page.on('request', (r) => { if (r.method() === 'PATCH' && /calendar_items/.test(r.url())) body = r.postDataJSON(); });
  await page.goto('/centro/plan-del-mes');
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(page.locator('.mv-post').first()).toContainText('Volumen en el frente');
  // La tarjeta entra con un movimiento corto; se arrastra cuando ya está quieta.
  await page.waitForTimeout(1200);
  await page.locator('.mv-post').nth(2).dragTo(page.locator('.mv-day').nth(19));
  await expect.poll(() => body.starts_at).toBe(at(20, 12));
});
