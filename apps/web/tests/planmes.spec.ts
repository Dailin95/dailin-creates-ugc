import { expect, test } from '@playwright/test';
import { fake, watch, type Tables } from './fake';

const id = (n: number) => `ddddddd${n}-0000-4000-8000-000000000000`;
const now = new Date();
const at = (day: number, h: number) => new Date(now.getFullYear(), now.getMonth(), day, h).toISOString();
const name = new Intl.DateTimeFormat('es', { month: 'long' }).format(now);
const post = (n: number, title: string, starts_at: string, notes: string | null = null) => ({ id: id(n), title: `Publicar: ${title}`, kind: 'post', starts_at, done: false, piece_id: null, campaign_id: null, notes, cover_path: null, video_url: null, caption: 'Hola', account_id: null });
const DATA = (): Tables => ({
  brand_notes: [
    { id: id(1), section: 'estrategia', body: `${name.toUpperCase()} ${now.getFullYear()} · Mi horario\nA las 12:00 el tema completo.\n\nA las 7:00 otro ángulo.` },
    { id: id(2), section: 'estrategia', body: 'Una nota normal de estrategia' }
  ],
  calendar_items: [post(3, 'Un reel con un título bastante largo para que baje de línea en el teléfono', at(3, 12)), post(4, 'Segundo ángulo', at(3, 19), 'Trial reel: sí\nNota mía'), post(5, 'Otra semana', at(20, 12))]
});
for (const [device, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const)
  test(`plan del mes: se lee, se edita y se marca trial (${device})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA());
    const errs = watch(page);
    const sent: { url: string; method: string; body: Record<string, string> }[] = [];
    page.on('request', (r) => { if (/rest\/v1\/(brand_notes|calendar_items)/.test(r.url()) && ['PATCH', 'POST'].includes(r.method())) sent.push({ url: r.url(), method: r.method(), body: r.postDataJSON() }); });
    const fits = () => page.evaluate(() => [...document.querySelectorAll('.pm *')].filter((e) => !e.closest('.pm-weeks')).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); }).length);
    await page.goto('/centro/plan-del-mes');
    await expect(page.locator('.pm-sum')).toContainText('3 posts · 1 como trial');
    await expect(page.getByText('Una nota normal de estrategia')).toHaveCount(0);
    await page.getByRole('tab', { name: 'Mi estrategia' }).click();
    await page.getByRole('button', { name: 'Mi horario' }).click();
    await expect(page.getByText('A las 7:00 otro ángulo.')).toBeVisible();
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/pm-plan-${width}.png` });
    await page.getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Qué dice').fill('Un post al día.');
    expect(await fits()).toBe(0);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/pm-editar-${width}.png` });
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => sent.at(-1)?.body.body).toBe(`${name.toUpperCase()} ${now.getFullYear()} · Mi horario\nUn post al día.`);
    expect(sent.at(-1)?.url).toContain(id(1));
    await page.getByRole('button', { name: '+ Agregar una parte' }).click();
    await page.getByLabel('Título').fill('Meta');
    await page.getByLabel('Qué dice').fill('Grabar sin miedo.');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => sent.at(-1)?.method).toBe('POST');
    expect(sent.at(-1)?.body).toMatchObject({ section: 'estrategia', body: `${name.toUpperCase()} ${now.getFullYear()} · Meta\nGrabar sin miedo.` });
    await page.getByRole('tab', { name: 'Mis posts' }).click();
    await page.getByRole('group', { name: 'Semana' }).getByRole('button').first().click();
    const row = page.locator('.pm-post').filter({ hasText: 'Un reel con un título' });
    await row.getByText('Cambiar').click();
    expect(await fits()).toBe(0);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/pm-posts-${width}.png` });
    await row.getByRole('button', { name: 'Pasar a trial' }).click();
    await expect.poll(() => sent.at(-1)?.body.notes).toBe('Trial reel: sí');
    const two = page.locator('.pm-post').filter({ hasText: 'Segundo ángulo' });
    await two.getByText('Cambiar').click();
    await two.getByRole('button', { name: 'Quitar de trial' }).click();
    await expect.poll(() => sent.at(-1)?.body.notes).toBe('Nota mía');
    await two.getByLabel('Día y hora').fill(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-05T18:30`);
    await two.getByLabel('Día y hora').blur();
    await expect.poll(() => sent.at(-1)?.body.starts_at).toBe(await page.evaluate(([y, m]) => new Date(y, m, 5, 18, 30).toISOString(), [now.getFullYear(), now.getMonth()]));
    await two.locator('.pm-open').click();
    await expect(page.getByRole('dialog', { name: 'Publicación' })).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar' }).click();
    await page.getByRole('button', { name: 'Mes siguiente' }).click();
    await expect(page.getByRole('tab', { name: 'Mi estrategia' })).toBeVisible();
    await page.goto('/centro/mi-marca');
    await expect(page.getByText('Una nota normal de estrategia')).toBeVisible();
    await expect(page.getByText('A las 12:00 el tema completo.')).toHaveCount(0);
    expect(errs).toEqual([]);
  });
