import { expect, test, type BrowserContext } from '@playwright/test';
import { fake, watch, type Tables } from './fake';

/** «Mi Centro», la edición que se vende: se construye aparte y vive en /mi-centro/app/. */
const APP = '/mi-centro/app';
const at = (days: number, h = 12) => { const d = new Date(Date.now() + days * 864e5); d.setHours(h, 0, 0, 0); return d.toISOString(); };
const P = 'aaaaaaa1-0000-4000-8000-000000000000';
const DATA: Tables = {
  calendar_items: [['Grabar: Prueba', 'shoot', 0], ['Publicar: Prueba', 'post', 2]].map(([title, kind, d], i) => ({ id: `0000000${i}-0000-4000-8000-000000000000`, title, kind, starts_at: at(Number(d)), done: false, notes: '', piece_id: P })),
  studio_pieces: [{ id: P, title: 'Prueba', hook: 'Un gancho', format: 'UGC orgánico', status: 'script', script: null, series_id: null, project_name: null, updated_at: at(0), cover_path: null, final_asset_id: null }],
  scripts: [{ id: 's1', title: 'Prueba', hook: 'Un gancho', body: 'GUION\nHola.\n\nTOMAS\n1. (3 s) Yo', cta: '', language: 'es', created_at: at(0), updated_at: at(0), idea_id: null }],
  members: [{ handle: 'ana-ugc' }],
  settings: [{ language: 'es', preferences: { name: 'Ana', brand: 'Ana Crea', ig: 'ana.crea' } }]
};
/** La misma sesión de mentira, con el nombre que usa esta edición en el dispositivo. */
async function enter(ctx: BrowserContext, t: Tables = DATA) {
  await fake(ctx, t);
  await ctx.addInitScript(() => { const s = localStorage.getItem('sb-mock-auth-token'); if (s) localStorage.setItem('mc:sb-mock-auth-token', s); });
}
const PATHS = ['', 'agenda', 'calendario', 'plan-del-mes', 'plan', 'avisos', 'grabar', 'tablero', 'sesion', 'grabacion', 'teleprompter', 'reutilizar', 'publicaciones', 'terminados', 'resultados', 'cuentas', 'guiones', 'ideas', 'ganchos', 'estratega', 'galeria', 'biblioteca', 'tags', 'montaje', 'edicion', 'portadas', 'studio', 'archivo', 'equipo', 'conectar', 'mi-marca', 'recursos', 'marcas', 'ofertas', 'solicitudes', 'oportunidades', 'campanas', 'email', 'cotizar', 'documentos', 'contratos/registro', 'tarifas', 'finanzas', 'portafolio', 'visitas', 'media-kit', 'links', 'ajustes', 'mas'];

for (const [name, width] of [['teléfono', 390], ['computadora', 1280]] as const) {
  test.describe(name, () => {
    test.use({ viewport: { width, height: 844 } });
    for (const empty of [false, true]) for (const p of PATHS) {
      test(`abre ${p || 'inicio'}${empty ? ' vacía' : ''} sin nada de Dailin`, async ({ page, context }) => {
        await enter(context, empty ? {} : DATA);
        const errs = watch(page);
        await page.goto(`${APP}/centro${p && `/${p}`}`);
        await expect(page.locator('h1').first()).toBeAttached();
        await page.waitForTimeout(500);
        await expect(page.getByText('Volver a Inicio')).toHaveCount(0);
        expect(page.url()).not.toContain('login');
        const text = await page.locator('body').innerText();
        expect(text).not.toMatch(/dailin|the launch era|sideshift|\bdrive\b|próximo turno|undefined|\bnull\b/i);
        const wide = await page.evaluate(() => {
          const slides = (e: Element | null): boolean => Boolean(e && e !== document.body && (/(auto|scroll)/.test(getComputedStyle(e).overflowX) || slides(e.parentElement)));
          return [...document.querySelectorAll('.content button, .content a, .content input, .content h1, .content h2')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 2 || r.left < -2) && !slides(e.parentElement); }).map((e) => (e.textContent ?? '').slice(0, 40));
        });
        expect(wide).toEqual([]);
        expect(errs).toEqual([]);
      });
    }
  });
}

test('una dirección con id se abre directo aunque el servidor no la conozca', async ({ page, context }) => {
  await enter(context);
  await page.goto(`${APP}/centro/post/${P}?t=guion`);
  await expect(page).toHaveURL(new RegExp(`${APP}/centro/post/${P}`));
  await expect(page.locator('h1').first()).toContainText('Prueba');
});

test('lo que se guarda en el dispositivo no se mezcla con el Centro de Dailin', async ({ page, context }) => {
  await enter(context);
  await page.goto(`${APP}/centro/ajustes`);
  await expect(page.getByLabel('Tu marca')).toHaveValue('Ana Crea');
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((k) => !k.startsWith('mc:'))).toEqual(['sb-mock-auth-token']);
});

test('página pública: se lee sin sesión y dice de quién es', async ({ page, context }) => {
  await enter(context, { portfolio_settings: [{ display_name: 'Ana Crea', headline: 'Videos', bio: 'Hola, hago videos.', contact_email: 'ana@example.com', socials: {}, sections: [], is_published: true }] });
  const seen: string[] = [];
  page.on('request', (q) => { if (q.url().includes('/rest/v1/') && q.method() !== 'OPTIONS') seen.push(`${q.headers()['x-vitrina']}|${q.headers().authorization}`); });
  const errs = watch(page);
  await page.goto(`${APP}/v/?ana-ugc`);
  await expect(page).toHaveURL(new RegExp(`${APP}/c/ana-ugc/$`));
  await expect(page.locator('h1').first()).toContainText(/ana/i);
  await expect(page.locator('body')).not.toContainText(/dailin/i);
  expect(seen.length).toBeGreaterThan(0);
  expect(new Set(seen)).toEqual(new Set(['ana-ugc|Bearer x']));
  await page.goto(`${APP}/v/?ana-ugc/links`);
  await expect(page).toHaveURL(/\/c\/ana-ugc\/links$/);
  expect(errs).toEqual([]);
});

test('primera vez: pide el código con el correo de la compra', async ({ page, context }) => {
  await context.route('https://mock.supabase.co/functions/v1/venta', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { ok: true } }));
  await page.goto(`${APP}/centro/login/?nueva=1`);
  await page.getByLabel('Correo').fill('ana@example.com');
  const sent = page.waitForRequest((q) => q.url().endsWith('/venta') && q.method() === 'POST');
  await page.getByRole('button', { name: 'Enviarme el código' }).click();
  expect((await sent).postDataJSON()).toEqual({ action: 'code', email: 'ana@example.com' });
  await expect(page.getByLabel('Código del correo')).toBeVisible();
});

test('conectar con Claude: enlace, instrucciones y pegar un trabajo', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await enter(context);
  let pasted: unknown;
  await context.route('**/rest/v1/rpc/**', (r) => {
    const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: h });
    if (r.request().url().endsWith('new_claude_link')) return r.fulfill({ status: 200, headers: h, json: 'a'.repeat(64) });
    if (r.request().url().endsWith('paste_package')) pasted = r.request().postDataJSON();
    return r.fulfill({ status: 200, headers: h, json: null });
  });
  await page.goto(`${APP}/centro/conectar`);
  await page.getByRole('button', { name: 'Crear mi enlace' }).click();
  await expect(page.locator('.cx-url').first()).toHaveText(`https://mock.supabase.co/functions/v1/claude/${'a'.repeat(64)}`);
  await page.getByRole('button', { name: 'Copiar instrucciones del equipo' }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  for (const n of ['ALMA', 'MAYA', 'CLEO', 'NOVA', 'VERA', 'guardar_paquete']) expect(text).toContain(n);
  await page.getByLabel('Pegar un trabajo').fill('Listo:\n```json\n{"titulo":"Uno","guion":"Hola",}\n```');
  await page.getByRole('button', { name: 'Guardar en Tu equipo' }).click();
  await expect(page.getByText('Quedó en Tu equipo')).toBeVisible();
  expect(pasted).toEqual({ p: { titulo: 'Uno', guion: 'Hola' } });
});

test('un video subido se queda en el dispositivo y se puede ver', async ({ page, context }) => {
  await enter(context, { ...DATA, media_assets: [] });
  const saved = page.waitForRequest((q) => q.url().includes('/rest/v1/media_assets') && q.method() === 'POST');
  await page.goto(`${APP}/centro/biblioteca`);
  await page.locator('input[type=file]').first().setInputFiles('tests/media/voz.mp4');
  const row = (await saved).postDataJSON() as { drive_file_id: string } | { drive_file_id: string }[];
  const id = (Array.isArray(row) ? row[0] : row).drive_file_id;
  expect(id).toMatch(/^local-/);
  const size = await page.evaluate((k) => new Promise<number>((ok) => { const r = indexedDB.open('videos'); r.onsuccess = () => { const g = r.result.transaction('blobs').objectStore('blobs').get(k); g.onsuccess = () => ok((g.result as Blob).size); }; }), id);
  expect(size).toBeGreaterThan(1000);
});

test('página de venta: pide lo necesario, manda a Stripe y cierra bien', async ({ page, context }) => {
  let open = true;
  const sent: Record<string, unknown>[] = [];
  await context.route('https://mock.supabase.co/functions/v1/venta', (r) => {
    const b = r.request().postDataJSON() as Record<string, unknown>;
    sent.push(b);
    return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: b.action === 'shop' ? { open, price_cents: 2799 } : { url: 'https://checkout.stripe.com/prueba' } });
  });
  await context.route('https://checkout.stripe.com/**', (r) => r.fulfill({ status: 200, body: 'Stripe' }));
  await page.goto('/tarjetas/mi-centro/');
  await expect(page).toHaveURL(/\/mi-centro\/$/);
  await page.getByLabel('Tu nombre').fill('Ana');
  await page.getByLabel('Tu correo').fill('ana@example.com');
  await page.getByRole('button', { name: /Ir a pagar/ }).click();
  await expect(page.getByRole('alert')).toContainText('condiciones');
  await page.locator('[name=agree]').check();
  await page.getByRole('button', { name: /Ir a pagar/ }).click();
  await expect(page).toHaveURL('https://checkout.stripe.com/prueba');
  expect(sent.at(-1)).toEqual({ action: 'checkout', email: 'ana@example.com', name: 'Ana', agree: true, news: false });
  open = false;
  await page.goto('/mi-centro/');
  await expect(page.getByText('La venta todavía no está abierta.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Ir a pagar/ })).toBeHidden();
});

test('en el Centro de Dailin: no se puede abrir la venta si algo falta', async ({ page, context }) => {
  await fake(context, { center_shop: [{ price_cents: 2799, is_open: false, follow: false, address: '' }], center_orders: [] });
  await page.goto('/centro/venta');
  await expect(page.getByText('La venta está cerrada')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Abrir la venta' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Encender seguimiento' })).toBeDisabled();
});
