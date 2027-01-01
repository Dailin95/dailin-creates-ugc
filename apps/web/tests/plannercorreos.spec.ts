import { expect, test } from '@playwright/test';
import { due, PLAN, planMail } from '../../../supabase/functions/planner/marketing';
import { fake, watch } from './fake';

const DAY = 86_400_000, NOW = Date.parse('2027-01-10T15:20:00Z'), ago = (d: number) => new Date(NOW - d * DAY).toISOString();
const who = (p = {}) => ({ news: true, verified_at: ago(20), news_at: ago(20), mail_step: 0, mail_at: null, ...p });
const o = { name: '', bye: 'https://x.co/baja?t=1', address: 'PO Box 1, Lake Worth, FL', file: (p: string) => `https://x.co/${p}` };

test('plan de correos: a quién le toca y cuándo', () => {
  expect(due(who(), {}, true, NOW)).toBe(1);
  expect(due(who({ news: false }), {}, true, NOW)).toBe(0);
  expect(due(who({ verified_at: null }), {}, true, NOW)).toBe(0);
  expect(due(who({ news_at: ago(0.5) }), {}, true, NOW)).toBe(0);
  // Nunca dos seguidos: el segundo espera desde el primero, no desde que entró.
  expect(due(who({ mail_step: 1, mail_at: ago(2) }), {}, true, NOW)).toBe(0);
  expect(due(who({ mail_step: 1, mail_at: ago(3) }), {}, true, NOW)).toBe(2);
  expect(due(who({ mail_step: 1, mail_at: ago(4) }), { 2: { off: true } }, true, NOW)).toBe(3);
  expect(due(who({ mail_step: 3, mail_at: ago(9) }), {}, false, NOW)).toBe(0);
  expect(due(who({ mail_step: 3, mail_at: ago(9) }), {}, true, NOW)).toBe(4);
  expect(due(who({ mail_step: 4, mail_at: ago(90) }), {}, true, NOW)).toBe(0);
});

test('plan de correos: lleva baja, dirección y lo que ella escribió, sin código suelto', () => {
  PLAN.forEach((_, i) => {
    const m = planMail(i + 1, {}, {}, o);
    for (const t of [m.html, m.text]) { expect(t).toContain('PO Box 1'); expect(t).toContain('https://x.co/baja?t=1'); expect(t).not.toMatch(/nombre\}|undefined/); }
    expect(m.text).toContain('\n\nHola:\n\n');
    expect(m.html).not.toContain('<img');
    expect(m.text).not.toMatch(/\bmira\b|abrumad/i);
  });
  const m = planMail(1, { 1: { title: '<b>Hola</b> {nombre}', button: ' ' } }, { logo: 'u/brand/l.png', photo: 'u/brand/f.jpg', accent: 'red;x' }, { ...o, name: '<Ana>' });
  expect(m.html).not.toMatch(/<b>Hola|<Ana>|red;x/);
  expect(m.html.match(/<img/g)).toHaveLength(2);
  expect(m.text).toContain('Llenar mi mes');
});

const person = (i: number, p = {}) => ({ id: `p${i}`, email: `persona${i}@example.com`, name: i % 2 ? `Persona ${i}` : '', news: i < 3, verified_at: '2026-12-29T23:00:00Z', created_at: '2026-12-29T22:59:00Z', sent: i === 1 ? [1] : [], ...p });
const TABLES = {
  planner_people: [1, 2, 3].map((i) => person(i)),
  planner_stats: [{ visits: 8, taps: 7, asked: 3, entered: 3, news: 2, returned: 1, days: Array.from({ length: 30 }, (_, i) => ({ d: new Date(Date.UTC(2026, 11, 3 + i)).toISOString().slice(0, 10), n: i === 26 ? 3 : 0 })), sources: [{ k: 'Instagram', n: 4 }, { k: 'Directo', n: 3 }], people: [{ id: 'p1', saves: 24, seen: '2026-12-29T23:58:00Z' }, { id: 'p2', saves: 4, seen: '2026-12-30T01:02:00Z' }] }],
  planner_marketing: [{ is_on: false, address: '', look: { logo: '' }, mails: {} }],
  center_shop: [{ is_open: false }]
};

test('planner en el Centro: analíticas, lista y plan de correos en cada tamaño', async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fake(context, TABLES);
  const errs = watch(page), sent: Record<string, unknown>[] = [];
  page.on('request', (r) => { if (r.method() === 'PATCH' && r.url().includes('planner_marketing')) sent.push(r.postDataJSON() as Record<string, unknown>); });
  await context.route('**/functions/v1/planner', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { ok: true, to: 'prueba@example.com' } }));
  for (const [w, h] of [[320, 640], [390, 844], [820, 1180], [1280, 860]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const [t, text] of [['numeros', 'Tocaron el planner'], ['lista', 'persona3@example.com'], ['correos', 'El plan está apagado']]) {
      await page.goto(`/centro/planner?t=${t}`);
      await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
      expect(await page.evaluate(() => [...document.querySelectorAll('.main button, .main a, .main input, .main iframe, .main label')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 2 && !x.closest('.hub-tabs') && (r.right > innerWidth + 1 || r.left < -1); }).map((x) => x.textContent?.slice(0, 30) || x.tagName))).toEqual([]);
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/pl-${t}-${w}.png`, fullPage: true });
    }
  }
  // Sin dirección no se enciende; con ella sí, y pregunta antes.
  await page.getByRole('button', { name: 'Encender el plan' }).click();
  await expect(page.getByText('Escribe primero tu dirección postal.')).toBeVisible();
  expect(sent.some((x) => x.is_on)).toBe(false);
  await page.getByLabel('Tu dirección postal').fill('PO Box 1, Lake Worth, FL 33460');
  page.on('dialog', (d) => { expect(d.message()).toContain('(hoy: 2)'); void d.accept(); });
  await page.getByRole('button', { name: 'Encender el plan' }).click();
  await expect(page.getByText('El plan está encendido')).toBeVisible();
  expect(sent.at(-1)).toEqual({ is_on: true });
  // Logo y foto quedan en el correo.
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 300, height: 120 } });
  await page.getByLabel('Subir mi logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('Logo guardado')).toBeVisible();
  await page.getByLabel('Subir mi foto').setInputFiles({ name: 'yo.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('Foto guardada')).toBeVisible();
  const mail = page.frameLocator('iframe[title="Vista previa del correo"]');
  await expect(mail.locator('img')).toHaveCount(2);
  expect(JSON.stringify(sent.at(-1)?.look)).toMatch(/logo-\d+\.png.*planner-\d+\.jpg/);
  await page.getByRole('button', { name: 'No tienes que grabar' }).click();
  await page.getByText('Cambiar el texto del correo 2').click();
  await page.getByLabel('Título', { exact: true }).fill('Graba los sábados');
  await expect(mail.getByRole('heading', { name: 'Graba los sábados' })).toBeVisible();
  await page.getByRole('button', { name: 'Enviarme una prueba' }).click();
  await expect(page.getByText('Prueba enviada a prueba@example.com')).toBeVisible();
  // La vista previa va en un marco cerrado: ahí el simulador no puede guardar la sesión y lo anota.
  expect(errs.filter((x) => !/sandboxed/.test(x))).toEqual([]);
});

test('planner: darse de baja desde el correo', async ({ page, context }) => {
  let got = '';
  await context.route('**/functions/v1/planner', (r) => { got = r.request().postData() ?? ''; return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { ok: true } }); });
  await page.goto('/tarjetas/planner/baja/?t=abc');
  await page.getByRole('button', { name: 'Darme de baja' }).click();
  await expect(page.getByRole('heading', { name: 'Listo' })).toBeVisible();
  expect(JSON.parse(got)).toEqual({ action: 'bye', t: 'abc' });
});
