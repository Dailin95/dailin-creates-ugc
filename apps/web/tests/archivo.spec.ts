import { expect, test } from '@playwright/test';
import { fake, watch, type Tables } from './fake';

const id = (n: number) => `aaaaaaa${n}-0000-4000-8000-000000000000`;
const piece = (n: number, title: string, status: string, more = {}) => ({ id: id(n), title, hook: 'Un gancho', format: 'UGC orgánico', status, script: null, series_id: null, project_name: null, archived_at: null, archived_dates: [], updated_at: new Date().toISOString(), created_at: new Date().toISOString(), sort_order: n, ...more });
const soon = new Date(Date.now() + 864e5).toISOString();
const DATA = (): Tables => ({
  studio_pieces: [
    piece(1, 'Video que sí hago', 'script'),
    piece(2, 'Perfume guardado con un título bastante largo para el teléfono', 'script', { archived_at: soon, archived_dates: [{ kind: 'post', starts_at: soon, caption: 'Texto guardado' }] }),
    piece(3, 'Idea guardada', 'idea', { archived_at: soon })
  ],
  scripts: [{ id: 's2', title: 'Perfume guardado con un título bastante largo para el teléfono', hook: 'h', body: 'GUION\nHola', cta: null, language: 'es' }],
  calendar_items: [{ id: id(9), title: 'Publicar: Post suelto', kind: 'post', starts_at: soon, done: false, piece_id: null, campaign_id: null, notes: null, cover_path: null, video_url: null, caption: 'Hola', account_id: null }]
});
for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const)
  test(`archivo: sale de las listas, se ve aparte y vuelve (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA());
    const errs = watch(page);
    const calls: string[] = [];
    page.on('request', (r) => { if (r.url().includes('/rpc/') && r.method() === 'POST') calls.push(`${r.url().split('/rpc/')[1]} ${Object.values(r.postDataJSON() ?? {}).join()}`); });
    await page.goto('/centro/grabar');
    await expect(page.getByText('Video que sí hago')).toBeVisible();
    await expect(page.getByText('Perfume guardado')).toHaveCount(0);
    await page.getByRole('button', { name: 'Archivar Video que sí hago' }).click();
    await expect(page.getByText('Video que sí hago')).toHaveCount(0);
    expect(calls).toContain(`archive_piece ${id(1)}`);
    await page.goto('/centro/ideas');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Idea guardada')).toHaveCount(0);
    await page.goto('/centro/guiones');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Perfume guardado')).toHaveCount(0);
    await page.goto('/centro/archivo');
    await expect(page.locator('.arc-row')).toHaveCount(2);
    await page.getByText('Ver su caption').click();
    await expect(page.getByText('Texto guardado')).toBeVisible();
    expect(await page.evaluate(() => [...document.querySelectorAll('.arc *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); }).length)).toBe(0);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/archivo-${width}.png` });
    await page.getByRole('button', { name: /Devolver Perfume/ }).click();
    await expect(page.locator('.arc-row')).toHaveCount(1);
    expect(calls).toContain(`restore_piece ${id(2)}`);
    await page.goto('/centro/studio');
    await page.getByRole('button', { name: 'Lista', exact: true }).click();
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/studio-${width}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Archivar Video que sí hago' }).click();
    await expect(page.locator('.st-piece')).toHaveCount(0);
    await page.goto('/centro/agenda');
    await page.getByRole('tab', { name: /Publicar/ }).or(page.getByRole('button', { name: /^Publicar/ })).first().click();
    await page.getByText('Post suelto').first().click();
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/post-${width}.png`, fullPage: true });
    await page.getByRole('button', { name: 'No lo voy a publicar: archivar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(calls).toContain(`archive_event ${id(9)}`);
    expect(errs).toEqual([]);
  });
