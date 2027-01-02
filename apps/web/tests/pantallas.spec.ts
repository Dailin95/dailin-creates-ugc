import { expect, test } from '@playwright/test';
import { GONE, HUBS, MODULES, whatOf } from '../src/lib/modules';
import { fake, watch, type Tables } from './fake';

const at = (days: number, h = 12) => { const d = new Date(Date.now() + days * 864e5); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const P = 'aaaaaaa1-0000-4000-8000-000000000000';
const script = 'GUION\nLlevo semanas con esta idea.\n\nY hoy por fin la grabé, con mi teléfono y una ventana.\n\nTOMAS\n1. (3 s) Yo hablando\n\nPOST\nUna frase\nCaption: hola\n\nCARRUSEL\nUno\n\nDos\n\nTres\nCaption: chao';
const DATA: Tables = {
  calendar_items: [['Grabar: Prueba', 'shoot', 0], ['Publicar: Prueba', 'post', 2], ['Editar: Prueba', 'edit', 1]].map(([title, kind, d], i) => ({ id: `0000000${i}-0000-4000-8000-000000000000`, title, kind, starts_at: at(Number(d)), done: false, piece_id: P, notes: null, cover_path: null, video_url: null, caption: null, account_id: null })),
  studio_pieces: [{ id: P, title: 'Prueba', hook: 'Un gancho', format: 'UGC orgánico', status: 'script', script: null, series_id: null, project_name: null, updated_at: at(0), cover_path: null, final_asset_id: null }],
  scripts: [{ id: 's1', title: 'Prueba', hook: 'Un gancho', body: script, cta: '', language: 'es', created_at: at(0), updated_at: at(0), idea_id: null }]
};

const SIZES = [['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 800]] as const;
for (const [name, width, height] of SIZES) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 1200 });
    for (const path of [...MODULES.map((m) => m.to), '/centro/mas', '/']) {
      test(`abre ${path}`, async ({ page, context }) => {
        await fake(context, path === '/' ? {} : DATA);
        const errs = watch(page);
        await page.goto(path);
        // El editor de portadas ocupa toda la pantalla en el teléfono y esconde su título.
        await expect(page.locator('h1').first()).toBeAttached();
        await page.waitForTimeout(700);
        await expect(page.getByText('Volver a Inicio')).toHaveCount(0);
        // Nada se sale por los lados (las filas que se deslizan no cuentan).
        const wide = await page.evaluate(() => {
          const w = window.innerWidth;
          const slides = (e: Element | null): boolean => Boolean(e && e !== document.body && (/(auto|scroll)/.test(getComputedStyle(e).overflowX) || slides(e.parentElement)));
          return [...document.querySelectorAll('.content button, .content a, .content input, .content h1, .content h2')].filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && (r.right > w + 2 || r.left < -2) && !slides(e.parentElement);
          }).map((e) => `${e.className || e.tagName}: ${(e.textContent ?? '').slice(0, 30)}`);
        });
        expect(wide).toEqual([]);
        expect(errs).toEqual([]);
      });
    }
  });
}

test('el menú llega a todas las pantallas', () => {
  const tabs = HUBS.flatMap((h) => h.tabs.map((t) => t.to));
  expect(new Set(tabs).size).toBe(tabs.length);
  expect(tabs.slice().sort()).toEqual(MODULES.map((m) => m.to).sort());
});

test('las pestañas de un puesto cambian de pantalla', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fake(context, DATA);
  await page.goto('/centro');
  await page.locator('.tabs').getByRole('link', { name: 'Grabar' }).click();
  await expect(page).toHaveURL(/\/centro\/grabar$/);
  await page.locator('.hub-tabs').getByRole('link', { name: 'Varios seguidos' }).click();
  await expect(page).toHaveURL(/sesion/);
  await expect(page.locator('.tabs .tab.active')).toHaveText(/Grabar/);
});

test('cada pantalla dice para qué sirve, y el Menú las enseña todas', async ({ page, context }) => {
  for (const m of MODULES) expect(whatOf(m.to), m.to).not.toBe('');
  await page.setViewportSize({ width: 390, height: 844 });
  await fake(context, DATA);
  await page.goto('/centro/mas');
  const shown = HUBS.flatMap((h) => h.tabs.filter((t) => !t.inner));
  await expect(page.locator('.mn-hub a, a.mn-hub')).toHaveCount(shown.length);
  // Cerrado no se hace largo (abierto pasaba de 4800). Con margen: el alto cambia según la letra instalada.
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(2400);
  await page.getByRole('button', { name: 'Negocio' }).click();
  await expect(page.getByRole('link', { name: /Cotizar/ })).toBeVisible();
  await page.getByLabel('Buscar pantalla').fill('analíticas');
  await page.locator('.mn-hits').getByRole('link', { name: /Resultados/ }).click();
  await expect(page).toHaveURL(/resultados/);
  await expect(page.locator('.hub-tabs .on')).toHaveText('Resultados');
});

test('las pantallas repetidas mandan a la que queda, y las de adentro siguen abriendo', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fake(context, DATA);
  for (const [from, to] of GONE) {
    await page.goto(`/centro/${from}`);
    await expect(page, from).toHaveURL(new RegExp(`/centro/${to}$`));
  }
  await page.goto('/centro');
  for (const t of ['Plan de la semana', 'Avisos']) await expect(page.locator('.hub-tabs').getByRole('link', { name: t })).toHaveCount(0);
  await page.goto('/centro/teleprompter');
  await expect(page.locator('.hub-tabs .on')).toHaveText('Teleprompter');
});
