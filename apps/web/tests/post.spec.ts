import { expect, test } from '@playwright/test';
import { nextPost, type FichaPost, type Post } from '../src/lib/post';
import { isWaiting } from '../src/lib/ficha';
import { fake, watch, type Tables } from './fake';

const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString();
const P = '11111111-0000-4000-8000-000000000001', M = '11111111-0000-4000-8000-000000000002', S = '22222222-0000-4000-8000-000000000001', S2 = '22222222-0000-4000-8000-000000000002', C = '33333333-0000-4000-8000-000000000001', B = '44444444-0000-4000-8000-000000000001', O = '55555555-0000-4000-8000-000000000001';
const post = (p: Partial<Post> = {}): Post => ({ id: P, title: 'Mi piel no siempre coopera', hook: 'Hoy mi piel dijo que no.', story: null, script: null, notes: null, format: 'UGC orgánico', platform: 'Instagram', duration: '30 s', status: 'script', project_name: null, final_asset_id: null, script_id: S, campaign_id: null, on_hold: false, archived_at: null, series: { name: 'Real Skin Diaries', kind: 'ugc' }, campaign: null, ...p });
const guion = { id: S, title: 'Mi piel no siempre coopera', hook: 'Hoy mi piel dijo que no.', body: 'GUION\nHoy mi piel dijo que no. Y aquí estoy, con todo y granito.\n\nTOMAS\n1. Tú a la cámara\n2. Manos con el gel', cta: '¿A ti también te pasa?', language: 'es' };
const f = (p: Partial<Post>, x: Partial<FichaPost> = {}): FichaPost => ({ post: post(p), guion, fechas: [], clips: [], final: null, ...x });

test('cada etapa tiene su siguiente paso, y una marca en espera no se graba', () => {
  expect(nextPost(f({}), []).main?.to).toContain('/centro/teleprompter');
  expect(nextPost(f({}), ['[PRODUCTO]']).main?.to).toBe(`/centro/guiones?g=${S}&editar=1`);
  expect(nextPost(f({}, { guion: null }), []).main?.act).toBe('write');
  expect(nextPost(f({ status: 'edit' }), []).also?.act).toBe('ready');
  expect(nextPost(f({ status: 'ready' }), []).also?.act).toBe('published');
  expect(nextPost(f({ format: 'Single post 1080 × 1350' }), []).title).toBe('Toca hacer el diseño');
  const hold = nextPost(f({ status: 'idea', on_hold: true, campaign_id: C }), []);
  expect([hold.title, hold.also]).toEqual(['Esperando a la marca', undefined]);
  expect(nextPost(f({ status: 'idea', campaign_id: C }), []).title).toBe('Ajusta el guion a lo que pide la marca');
  expect(isWaiting({ status: 'planning', opportunity_id: O }, [{ id: O, status: 'applied' }])).toBe(true);
  expect(isWaiting({ status: 'planning', opportunity_id: O }, [{ id: O, status: 'accepted' }])).toBe(false);
});

const camp = { id: C, title: 'Marca de prueba · 3 videos', brand_id: B, brief: 'Mostrar la app en pantalla', status: 'planning', fee: null, currency: 'USD', opportunity_id: O };
const DATA = (): Tables => ({
  studio_pieces: [{ ...post(), sort_order: 1, episode: null, series_id: null, hooks_alt: null, cover_text: null, created_at: day(-1), updated_at: day(-1) }, { ...post({ id: M, title: 'Marca 1 · Borrador', hook: 'It is 7 a.m.', status: 'idea', campaign_id: C, on_hold: true, script_id: S2, series: null, campaign: camp }), sort_order: 2, episode: null, series_id: null, hooks_alt: null, cover_text: null, created_at: day(-1), updated_at: day(-1) }],
  scripts: [guion, { ...guion, id: S2, title: 'Marca 1 · Borrador', hook: 'It is 7 a.m.', language: 'en', campaign_id: C }],
  calendar_items: [['shoot', 2], ['edit', 3], ['post', 5]].map(([kind, n]) => ({ id: `k-${kind}`, piece_id: P, title: `${kind}: Mi piel`, kind, starts_at: day(n as number), done: false, notes: null, cover_path: null, video_url: null, caption: kind === 'post' ? 'Hoy no cooperó, pero igual grabé.' : null, account_id: null, campaign_id: null })),
  campaigns: [camp],
  brands: [{ id: B, name: 'Marca de prueba', category: 'App', website: null, stage: 'contacted', notes: null }],
  opportunities: [{ id: O, title: 'Marca de prueba', source: 'SideShift', url: null, status: 'applied', offered_rate: null, currency: 'USD', notes: '', brand_id: B }]
});
for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`posts: los míos con su ficha, los de marcas aparte, y editar abre ese guion (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA());
    const errs = watch(page);
    const fits = async (sel: string) => expect(await page.evaluate((s) => [...document.querySelectorAll(`${s} *`)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > window.innerWidth + 1); }).map((e) => e.className || e.textContent), sel)).toEqual([]);
    const shot = async (n: string) => { if (process.env.SHOT) { await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.SHOT}/${n}-${width}.png`, fullPage: true }); } };
    await page.goto('/centro/studio');
    await expect(page.getByRole('button', { name: 'Mi piel no siempre coopera', exact: true })).toBeVisible();
    await expect(page.getByText('Marca 1 · Borrador')).toHaveCount(0);
    await shot('studio');
    await page.getByRole('button', { name: /De marcas/ }).click();
    await expect(page.getByText('En espera', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /Marca 1 · Borrador/ })).toBeVisible();
    await expect(page.locator('.bk-board, .st-piece')).toHaveCount(0);
    await expect(page.locator('.bp')).not.toContainText('Mi piel');
    await fits('.bp');
    await shot('de-marcas');
    await page.getByRole('button', { name: 'Mis posts' }).click();
    await page.getByRole('button', { name: 'Mi piel no siempre coopera', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Toca grabarlo' })).toBeVisible();
    await shot('ficha-post');
    for (const t of ['Video', 'Notas', 'Fechas']) { await page.getByRole('tab', { name: t }).click(); await fits('.fm'); }
    await expect(page.locator('.fp-date')).toHaveCount(3);
    await page.getByRole('tab', { name: 'Guion' }).click();
    await fits('.fm');
    await page.getByRole('link', { name: 'Editar guion' }).first().click();
    await expect(page.getByRole('heading', { name: 'Editar guion' }).first()).toBeVisible();
    await expect(page.getByLabel('Título del video')).toHaveValue('Mi piel no siempre coopera');
    await expect(page.getByPlaceholder('Buscar un guion')).toHaveCount(0);
    await shot('editar-guion');
    let sent: Record<string, unknown> = {};
    page.on('request', (r) => { if (r.method() === 'PATCH' && r.url().includes('/scripts')) sent = r.postDataJSON(); });
    await page.getByLabel('Hook exacto').fill('Hoy mi piel dijo: no.');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => sent.hook).toBe('Hoy mi piel dijo: no.');
    await expect(page.getByRole('heading', { name: 'Toca grabarlo' })).toBeVisible();
    await page.goto('/centro/guiones');
    await expect(page.getByText('De marcas que no han contestado (1)')).toBeVisible();
    await page.goto(`/centro/post/${M}`);
    await expect(page.getByRole('heading', { name: 'Esperando a la marca' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Grabar con teleprompter' })).toHaveCount(0);
    await fits('.fm');
    expect(errs).toEqual([]);
  });
}
test('«Me aceptaron» activa la campaña con lo que pide la marca', async ({ page, context }) => {
  await fake(context, DATA());
  await page.goto(`/centro/marcas/${B}`);
  await page.getByRole('button', { name: 'Me aceptaron' }).click();
  await page.getByLabel(/Pega aquí lo que te piden/).fill('3 videos de 15 segundos');
  const [r] = await Promise.all([page.waitForRequest((x) => x.url().includes('/rpc/activate_campaign')), page.getByRole('button', { name: 'Activar campaña' }).click()]);
  expect(r.postDataJSON()).toEqual({ p_campaign: C, p_asks: '3 videos de 15 segundos' });
});
