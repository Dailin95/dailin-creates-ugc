import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { expect, test, type BrowserContext } from '@playwright/test';
import { ART } from '../src/lib/cardlist';
import { cardMail } from '../../../supabase/functions/tarjetas/correos';
import { Bad, cleanCard, filesOf, sessionParams, validSignature } from '../../../supabase/functions/tarjetas/core';
import { fake, watch } from './fake';

const DOT = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64');
const API = 'https://mock.supabase.co/functions/v1/tarjetas';
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
type Body = { action: string; card?: Record<string, unknown>; token?: string; id?: string };
/** La función de mentira: responde lo que diga `answer`. */
async function api(ctx: BrowserContext, answer: (b: Body) => [number, unknown]) {
  await ctx.route(API, async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: H, body: 'ok' });
    const [status, json] = answer(r.request().postDataJSON() as Body);
    await r.fulfill({ status, headers: H, json });
  });
}
const card = (more = {}) => ({ occ: 'boda', lang: 'es', kick: 'La boda de', to: 'Ana', by: 'Ana', title: '¡Nos casamos!', msg: 'Hola', plate: 'lirios', paper: '', font: 'script', song: 'boda', slots: ['ringbox', 'bouquet', 'toast', 'loveletter', 'couple', 'aros'].map((st) => ({ st, photo: '', note: 'x' })), spots: [[10, 9], [88, 12], [7, 37], [93, 35], [7, 77], [93, 78]], crop: { z: 1, x: 50, y: 50 }, ...more });

/** Un .zip sin comprimir con la misma imagen en cada ruta. */
function zip(paths: string[]): Buffer {
  const files: Buffer[] = [];
  const index: Buffer[] = [];
  let at = 0;
  for (const p of paths) {
    const name = Buffer.from(p);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt32LE(DOT.length, 18);
    h.writeUInt32LE(DOT.length, 22);
    h.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt32LE(DOT.length, 20);
    c.writeUInt32LE(DOT.length, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt32LE(at, 42);
    files.push(h, name, DOT);
    index.push(c, name);
    at += 30 + name.length + DOT.length;
  }
  const dir = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(paths.length, 8);
  end.writeUInt16LE(paths.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...files, dir, end]);
}

test('en el sitio solo hay copias pequeñas de los diseños', () => {
  const have = (readdirSync('public/tarjetas/img', { recursive: true }) as string[]).filter((f) => /\.(webp|mp4)$/.test(f)).map((f) => f.replace('/', '__')).sort();
  expect(have).toEqual([...ART].sort());
  expect(ART.length).toBe(182);
  for (const f of have) expect(statSync(`public/tarjetas/img/${f.replace('__', '/')}`).size).toBeLessThan(f.endsWith('.mp4') ? 700_000 : 60_000);
});

test('la función revisa cada tarjeta y entrega solo sus diseños', async ({ page, context }) => {
  await api(context, () => [200, { open: false, price_cents: 799 }]);
  await page.goto('/tarjetas/');
  const all = await page.evaluate(() => {
    const C = (window as unknown as { PPCard: { O: Record<string, unknown>; PL: Record<string, unknown>; PAPERS: string[]; KEYS: string[]; files: (c: unknown) => string[] } }).PPCard;
    const out: [Record<string, unknown>, string[]][] = [];
    for (const occ of Object.keys(C.O)) for (const plate of Object.keys(C.PL)) for (const paper of ['', ...C.PAPERS]) for (const baby of ['nina', 'nino']) {
      const c = { occ, plate, paper, baby, slots: Array.from({ length: 6 }, (_, i) => ({ st: C.KEYS[(out.length + i) % C.KEYS.length], photo: '', note: '' })) };
      out.push([c, C.files(c)]);
    }
    return out;
  });
  for (const [c, files] of all) expect(filesOf(cleanCard(card(c))).sort()).toEqual([...files].sort());
  const img = `data:image/jpeg;base64,${DOT.toString('base64')}`;
  expect(cleanCard(card({ photo: img, extra: '<script>', to: ' Ana ' }))).toMatchObject({ to: 'Ana', photo: img });
  expect(cleanCard(card({ extra: 1 }))).not.toHaveProperty('extra');
  for (const bad of [{ to: ' ' }, { occ: '__proto__' }, { photo: 'javascript:alert(1)' }, { photo: 'data:image/svg+xml;base64,PHN2Zz4=' }, { photo: `${img}" onerror="x` }, { audio: 'https://x.co/a.mp3' }, { slots: [] }]) expect(() => cleanCard(card(bad))).toThrow(Bad);
  const p = sessionParams({ id: 'i', token: 't', lang: 'en', title: 'Hi' }, 799, 'https://x.co');
  expect(p).toMatchObject({ mode: 'payment', 'line_items[0][price_data][unit_amount]': '799', 'line_items[0][price_data][currency]': 'usd', 'metadata[card_order]': 'i' });
  const order = { id: 'abcdefgh', title: '<b>Ana</b>', token: 'f'.repeat(48), lang: 'es', amount_cents: 799, currency: 'USD', is_free: false };
  const m = cardMail(0, order, { mails: { 0: { message: 'Solo esto' } }, look: {}, address: '', file: (x) => x });
  expect(m.subject).toContain('<b>Ana</b>');
  expect(m.html).not.toContain('<b>Ana');
  // Aunque ella cambie el texto, el enlace que compró va siempre escrito.
  expect(m.text).toContain(`/tarjetas/ver/?t=${order.token}`);
  expect(await validSignature('{}', 't=1,v1=00', 'k')).toBe(false);
});

for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`la clienta hace su tarjeta y paga (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    const sent: Body[] = [];
    let fail = true;
    await api(context, (b) => {
      if (b.action === 'shop') return [200, { open: true, price_cents: 799, currency: 'USD' }];
      sent.push(b);
      if (fail) { fail = false; return [429, { error: 'busy' }]; }
      return [200, { url: 'http://127.0.0.1:4179/tarjetas/condiciones/?pago' }];
    });
    const errs = watch(page);
    await page.goto('/tarjetas/');
    await expect(page.locator('#cost')).toHaveText('$7.99 por tarjeta. Un solo pago.');
    await expect(page.locator('#centro')).toBeHidden();
    for (let i = 0; i < 8; i++) {
      await page.locator('.tile').nth(i).click();
      await expect(page.locator('#mini .pc')).toBeVisible();
      if (i < 7) await page.locator('#back').click();
    }
    await page.locator('#f-to').fill('');
    await page.locator('#buy').click();
    await expect(page.locator('#pay')).toBeHidden();
    await page.locator('#f-to').fill('Ana');
    await page.locator('#buy').click();
    await expect(page.getByText('sin cobrar')).toHaveCount(0);
    expect(await page.evaluate(() => [...document.querySelectorAll('.tb *, #pay *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); }).length)).toBe(0);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/comprar-${width}.png` });
    await page.getByRole('button', { name: 'Pagar $7.99' }).click();
    await expect(page.getByRole('alert')).toContainText('muchos pedidos');
    await page.getByLabel(/ideas y novedades/).check();
    await page.getByRole('button', { name: 'Pagar $7.99' }).click();
    await expect(page).toHaveURL(/condiciones\/\?pago/);
    expect(cleanCard(sent[1].card).to).toBe('Ana');
    expect(sent.map((x) => x.news)).toEqual([false, true]);
    expect(errs).toEqual([]);
  });

  test(`Dailin ve sus pedidos, cambia el precio y abre la venta (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    const id = 'aaaaaaa1-0000-4000-8000-000000000000';
    const order = { id, token: 'a'.repeat(48), status: 'paid', title: 'La boda de Ana y Luis con un nombre bastante largo', email: 'una.clienta.con.correo.largo@example.com', amount_cents: 799, currency: 'USD', is_free: false, paid_at: '2026-12-25T15:00:00Z', emailed_at: null, created_at: '2026-12-25T15:00:00Z' };
    const cloud = await fake(context, { card_shop: [{ price_cents: 799, is_open: false }], card_orders: [order, { ...order, id: id.replace('1', '2'), is_free: true, amount_cents: 0, email: null, status: 'off' }] });
    const calls: string[] = [];
    await api(context, (b) => { calls.push(`${b.action} ${b.id ?? ''}`.trim()); return b.action === 'status' ? [200, { connected: true, live: true, charges: true, hook: true }] : [200, { ok: true, to: order.email }]; });
    const errs = watch(page);
    const saved: unknown[] = [];
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/rest/v1/card_shop')) saved.push(r.postDataJSON()); });
    await page.goto('/centro/tarjetas');
    await expect(page.getByRole('button', { name: 'Abrir la venta' })).toBeDisabled();
    await page.locator('.tj input[type=file]').setInputFiles([{ name: 'otra.webp', mimeType: 'image/webp', buffer: DOT }]);
    await expect(page.getByText('Escogiste «otra.webp» y no trae los diseños')).toBeVisible();
    // En el teléfono entra el zip de los diseños; en la computadora, el de la primera versión de la app.
    const paths = ART.map((n) => (width < 700 ? `tarjetas/${n}` : `pop-peel-card-studio/public/img/${n.replace('__', '/')}`));
    await page.locator('.tj input[type=file]').setInputFiles([{ name: 'diseños 2.zip', mimeType: 'application/zip', buffer: zip(paths) }]);
    await expect(page.getByText('Falta subir tus diseños')).toHaveCount(0);
    expect([...cloud.keys()].filter((k) => k.includes('/tarjetas/')).length).toBe(182);
    await expect(page.getByText('1 venta · $7.99')).toBeVisible();
    await page.getByLabel('Precio por tarjeta (USD)').fill('0');
    await page.getByRole('button', { name: 'Guardar precio' }).click();
    expect(saved).toEqual([]);
    await page.getByLabel('Precio por tarjeta (USD)').fill('8.50');
    await page.getByRole('button', { name: 'Guardar precio' }).click();
    await expect.poll(() => saved[0]).toMatchObject({ price_cents: 850, is_open: false });
    await page.getByRole('button', { name: 'Abrir la venta' }).click();
    await expect(page.getByText('La venta está abierta')).toBeVisible();
    expect(saved[1]).toMatchObject({ price_cents: 850, is_open: true });
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/pedidos-${width}.png`, fullPage: true });
    expect(await page.evaluate(() => [...document.querySelectorAll('.tj *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); }).length)).toBe(0);
    await page.getByRole('button', { name: 'Reenviar correo' }).click();
    await page.getByRole('button', { name: 'Apagar enlace' }).click();
    await page.getByRole('button', { name: 'Borrar', exact: true }).first().click();
    await page.getByRole('button', { name: 'No borrar' }).click();
    expect(calls).toContain(`resend ${id}`);
    await expect.poll(() => calls).toContain(`off ${id}`);
    expect(calls.join()).not.toContain('erase');
    expect(errs).toEqual([]);
  });
}

test('quien recibe el enlace ve la tarjeta, y un enlace malo lo dice', async ({ page, context }) => {
  const clean = cleanCard(card({ msg: '<img src=x onerror=alert(1)>' }));
  const files = filesOf(clean);
  let paid = false;
  await api(context, () => paid ? [200, { card: 'https://mock.supabase.co/x/card.json', art: Object.fromEntries(files.map((f) => [f, `https://mock.supabase.co/x/${f}`])), title: 'La boda de Ana', lang: 'es' }] : [200, { pending: true }]);
  await context.route('https://mock.supabase.co/x/**', (r) => r.request().url().endsWith('.json') ? r.fulfill({ headers: H, json: clean }) : r.fulfill({ headers: H, contentType: 'image/webp', body: DOT }));
  const errs = watch(page);
  page.on('dialog', (d) => errs.push(d.message()));
  await page.goto('/tarjetas/ver/?t=nada');
  await expect(page.getByText('no está disponible')).toBeVisible();
  const token = 'b'.repeat(48);
  await page.goto(`/tarjetas/ver/?t=${token}&listo=1`);
  await expect(page.getByText('Confirmando tu pago')).toBeVisible();
  paid = true;
  await expect(page.getByRole('heading', { name: '¡Tu tarjeta está lista!' })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`\\?t=${token}$`));
  await page.getByRole('button', { name: 'Ver la tarjeta' }).click();
  await expect(page.locator('.pc .plq b')).toHaveText('Ana');
  await page.reload();
  await expect(page.locator('.pc .plq b')).toHaveText('Ana');
  expect(errs).toEqual([]);
});

for (const still of [false, true])
  test(`la tarjeta responde al dedo de principio a fin${still ? ' (con movimiento reducido no corre nada solo)' : ''}`, async ({ page, context }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: still ? 'reduce' : 'no-preference' });
    await api(context, () => [200, { open: false, price_cents: 799 }]);
    const errs = watch(page);
    await page.goto('/tarjetas/');
    await page.locator('.tile').nth(1).click();
    await page.locator('[data-k=s]').click();
    await page.getByRole('button', { name: 'Corazones' }).click();
    await expect(page.locator('#mini .air')).toHaveCount(1);
    await page.getByRole('button', { name: 'Lobster' }).click();
    await page.getByRole('button', { name: 'A mano' }).click();
    await page.locator('#see').click();
    const tap = (q: string) => page.evaluate((x) => document.querySelector<HTMLElement>(`#full ${x}`)?.click(), q);
    await expect(page.locator('#full .s0')).toHaveClass(/on/);
    await tap('.plq');
    if (!still) await expect(page.locator('#full video.cu.on')).toHaveCount(1);
    await expect(page.locator('#full .next')).toBeVisible({ timeout: 15_000 });
    if (!still) {
      await expect(page.locator('#full .flo')).toHaveCount(6, { timeout: 15_000 });
      for (let i = 1; i <= 6; i++) { await tap('.flo'); await expect(page.locator('#full .tray i.in')).toHaveCount(i); }
      await expect(page.getByText('¡Los atrapaste todos!')).toBeVisible();
    }
    await page.locator('#full .next').click();
    await expect(page.locator('#full .cell')).toHaveCount(6);
    await page.waitForTimeout(700);
    await page.locator('#full .next').click();
    if (!still) { await expect(page.locator('#full .next')).toBeHidden(); await tap('.lac'); }
    await expect(page.locator('#full .env')).toHaveCount(0);
    await expect(page.locator('#full .letter')).toBeVisible();
    await expect(page.locator('#full .free')).toHaveCount(6);
    if (still) { await expect(page.locator('#full .flo')).toHaveCount(0); await expect(page.locator('#full .love')).toBeHidden(); }
    else await expect(page.getByRole('button', { name: 'Lanzar corazones' })).toBeVisible();
    await page.locator('#quit').click();
    await expect(page.locator('#play')).toBeHidden();
    expect(errs).toEqual([]);
  });

test('el efecto que escoge la clienta llega a la tarjeta', () => {
  expect(cleanCard(card({ fx: 'bubble' })).fx).toBe('bubble');
  expect(cleanCard(card({ fx: '<b>' })).fx).toBe('');
  expect(cleanCard(card()).fx).toBe('');
});

test('las letras que escoge la clienta llegan a la tarjeta, y todas están en el sitio', () => {
  const js = readFileSync('public/tarjetas/card.js', 'utf8'), css = readFileSync('public/tarjetas/fonts.css', 'utf8');
  const table = (n: string) => [...js.slice(js.indexOf(`const ${n}={`), js.indexOf('};', js.indexOf(`const ${n}={`))).matchAll(/([\w']+):\['([^']+)',(\d+)/g)].map((m) => [m[1].replaceAll("'", ''), m[2], m[3]]);
  const titles = table('FONTS'), letters = table('LETS');
  expect(titles.length).toBe(18);
  expect(letters.length).toBe(4);
  for (const [k] of titles) expect(cleanCard(card({ font: k })).font).toBe(k);
  for (const [k] of letters) expect((cleanCard(card({ let: k })) as { let: string }).let).toBe(k);
  expect(cleanCard(card({ font: 'x"}', let: '<i>' }))).toMatchObject({ font: 'script', let: '' });
  for (const [, family, weight] of [...titles, ...letters]) {
    const face = css.split('\n').find((l) => l.includes(`"${family}"`) && l.includes(`font-weight:${weight}`)) ?? css.split('\n').find((l) => l.includes(`font-family:${family};font-weight:${weight}`));
    expect(face, family).toBeTruthy();
    expect(existsSync(`public/tarjetas/${/url\(([^)]+)\)/.exec(face!)![1]}`), family).toBe(true);
  }
});

test('cada efecto que ofrece la tienda lo conoce la función', () => {
  const html = readFileSync('public/tarjetas/index.html', 'utf8');
  const keys = [...html.slice(html.indexOf('fxs:{'), html.indexOf('}', html.indexOf('fxs:{'))).matchAll(/(\w+):'/g)].map((m) => m[1]);
  expect(keys.length).toBe(11);
  for (const k of keys) expect(cleanCard(card({ fx: k })).fx).toBe(k);
  expect(filesOf(cleanCard(card({ fx: 'mariposas' })))).toContain('s/butterfly.webp');
});

test('el sobre que escoge la clienta llega a la tarjeta, y uno inventado no', () => {
  expect(filesOf(cleanCard(card({ env: 'menta' })))).toEqual(expect.arrayContaining(['e/menta-c.webp', 'e/menta-f.webp']));
  expect(cleanCard(card({ env: '../x' })).env).toBe('');
  expect(filesOf(cleanCard(card()))).toContain('e/perla-c.webp');
});

test('en el iPhone suena aunque esté en silencio y la tarjeta llena la pantalla', async ({ page, context }) => {
  await page.setViewportSize({ width: 393, height: 793 });
  await fake(context, {});
  await api(context, () => [200, { open: false, price_cents: 799, currency: 'USD' }]);
  await page.addInitScript(() => {
    const set = (o: object, k: string, v: unknown) => Object.defineProperty(o, k, { value: v, configurable: true, writable: true });
    set(navigator, 'standalone', true);
    set(navigator, 'audioSession', { type: 'auto' });
    set(screen, 'width', 393);
    set(screen, 'height', 852);
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor() { super(); (window as unknown as { ctx: AudioContext }).ctx = this; } };
  });
  await page.goto('/tarjetas/');
  const sound = () => page.evaluate(() => ({ type: (navigator as unknown as { audioSession: { type: string } }).audioSession.type, state: (window as unknown as { ctx?: AudioContext }).ctx?.state }));
  expect(await sound()).toEqual({ type: 'auto', state: undefined });
  await page.evaluate(() => { (window as unknown as { PPCard: { listen: (d: object) => void } }).PPCard.listen({ occ: 'boda' }); });
  await expect.poll(async () => (await sound()).type).toBe('playback');
  // Una llamada o un toque a medias lo deja detenido: el siguiente toque lo devuelve.
  await page.evaluate(() => (window as unknown as { ctx: AudioContext }).ctx.suspend());
  await page.mouse.click(200, 300);
  await expect.poll(async () => (await sound()).state).toBe('running');
  // El volumen baja, se silencia, vuelve donde estaba y se recuerda; también con una canción propia.
  await page.locator('.tile').nth(1).click();
  await page.locator('#see').click();
  await page.locator('#full .mute').click();
  const slider = page.locator('#full .vol input');
  await slider.fill('30');
  const kept = () => page.evaluate(() => localStorage.getItem('pp-vol'));
  expect(await kept()).toBe('0.3');
  await page.getByRole('button', { name: 'Silenciar' }).click();
  await expect(page.locator('#full .pc')).toHaveClass(/muted/);
  expect(await kept()).toBe('0');
  await page.getByRole('button', { name: 'Poner sonido' }).click();
  await expect(slider).toHaveValue('30');
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/volumen.png` });
  await page.mouse.click(200, 120);
  await expect(page.locator('#full .vol')).toBeHidden();
  // El editor también llena la pantalla: antes quedaba una franja vacía abajo.
  expect(await page.evaluate(() => document.getElementById('ed')!.getBoundingClientRect().height)).toBe(852);
  expect(await page.evaluate(() => { const p = document.getElementById('play') as HTMLElement; p.hidden = false; return p.getBoundingClientRect().height; })).toBe(852);
});

test('si el teléfono no deja correr el video, el telón igual se abre', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await api(context, () => [200, { open: false, price_cents: 799 }]);
  await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  const errs = watch(page);
  await page.goto('/tarjetas/');
  // En la revelación primero se vota; la placa no abre antes.
  await page.locator('.tile', { hasText: 'Gender reveal' }).click();
  await page.locator('#see').click();
  const tap = (q: string) => page.evaluate((x) => document.querySelector<HTMLElement>(`#full ${x}`)?.click(), q);
  await tap('.plq');
  await page.waitForTimeout(600);
  await expect(page.locator('#full .s0')).not.toHaveClass(/go/);
  await tap('.vote button');
  await tap('.plq');
  await expect(page.locator('#full .cu.de')).toHaveCount(1);
  await expect(page.locator('#full .next')).toBeVisible({ timeout: 15_000 });
  expect(errs).toEqual([]);
});
