import { expect, test } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { fake, watch, type Tables } from './fake';
import { RATE, SFX, buildLayer, closest, makeSound, type Ev } from '../src/lib/sfx';
import { checkVoice } from '../src/lib/voicecheck';

/** Voz de mentira: sílabas con pausas entre frases. */
function voice(secs: number, talk: [number, number][]) {
  const v = new Float32Array(secs * RATE);
  for (let i = 0; i < v.length; i++) {
    const t = i / RATE;
    if (!talk.some(([a, b]) => t >= a && t < b)) continue;
    let s = 0;
    for (let k = 1; k < 14; k++) s += Math.sin(2 * Math.PI * 160 * k * t) / k;
    v[i] = s * (0.35 + 0.65 * Math.abs(Math.sin(t * 9))) * 0.16;
  }
  return v;
}
const V = voice(12, [[0.5, 3], [3.3, 6], [6.25, 9.5], [10, 11.5]]);
const TALK = [{ from: 0.4, to: 11.6 }];
const evs: Ev[] = SFX.flatMap((k, i) => [1 + i * 0.5, 6.4 + i * 0.5].map((at) => ({ id: `${k.id}-${at}`, at, what: k.label, kind: k.id, n: 6, span: 0.4 })));

test('los sonidos: distintos, fuertes en el silencio, bajo la voz, ninguno en la parte emocional y sin saturar', () => {
  const all = SFX.flatMap((k) => [false, true].map((s) => makeSound(k.id, s).data));
  expect(new Set(all.map((d) => d.slice(0, 3000).reduce((a, x, i) => a + x * ((i % 97) + 1), 0).toFixed(6))).size).toBe(SFX.length * 2);
  const calm = { from: 6.1, to: 9.7 };
  const r = buildLayer({ events: [...evs, { id: 'hueco', at: 3.12, what: 'x', kind: 'golpe' }, { id: 'antes', at: 6.12, what: 'x', kind: 'aire' }, { id: 'despues', at: 9.6, what: 'x', kind: 'aire' }], voice: V, talk: TALK, calm });
  expect(closest(r.layer, r.ears)!).toBeLessThan(-10);
  const of = (id: string) => r.cues.find((c) => c.id === id)!;
  expect(of('hueco').mode).toBe('full');
  expect(of('hueco').level).toBeGreaterThan(-7);
  expect(of('hueco').level).toBeLessThan(-4);
  // Encima de las palabras: entre 10 y 18 dB por debajo de la voz.
  for (const c of r.cues.filter((x) => x.mode === 'short' && x.kind !== 'tecla' && x.kind !== 'numero')) { expect(c.level).toBeLessThanOrEqual(-10); expect(c.level).toBeGreaterThanOrEqual(-18); }
  for (let i = Math.round(6.26 * RATE); i < 9.49 * RATE; i++) if (r.layer[i]) throw new Error(`Suena algo en la parte emocional (${(i / RATE).toFixed(3)} s)`);
  expect(of('antes').mode).toBe('full');
  expect(of('despues').mode).toBe('full');
  // Con la mezcla casi al tope baja el sonido, nunca la voz.
  const loud = V.map((x) => Math.max(-0.97, Math.min(0.97, x * 4)));
  const l = buildLayer({ events: evs, voice: loud, base: [loud], talk: TALK });
  expect(Math.max(...Array.from({ length: loud.length / 8 }, (_, i) => Math.abs(loud[i * 8] + l.layer[i * 8])))).toBeLessThanOrEqual(0.986);
});

test('si un sonido tapa una palabra, encuentra cuál es, lo baja y vuelve a comparar', async () => {
  const events: Ev[] = [{ id: 'bueno', at: 1.2, what: 'Entra el título', kind: 'aire' }, { id: 'malo', at: 2.2, what: 'Hace clic', kind: 'golpe' }];
  const [from, to] = [Math.round(2.19 * 16000), Math.round(2.3 * 16000)];
  // Oye «se intaparme» si alrededor del segundo 2,2 hay más de cierto brillo encima.
  const bright = (d: Float32Array) => { let e = 0; for (let i = from + 1; i < Math.min(to, d.length); i++) e += (d[i] - d[i - 1]) ** 2; return e; };
  let base = 0;
  const listen = (limit: number) => async (d: Float32Array) => { const e = bright(d); if (!base) base = e; return e > base + limit ? 'Se intaparme la voz.' : 'sin taparme, la voz'; };
  const run = (limit: number) => { base = 0; return checkVoice({ make: { events, voice: V.slice(0, 5 * RATE), talk: TALK }, listen: listen(limit), onStep: () => undefined, stop: () => false }); };
  const full = await run(1e-9);
  expect(full!.fixed).toHaveLength(1);
  expect(full!.fixed[0]).toMatchObject({ was: 'sin taparme', now: 'se intaparme', what: 'Hace clic', how: 'apagado' });
  expect(full!.trim).toEqual({ malo: 99 });
  expect((await run(1e9))!.fixed).toEqual([]);
});

const SAY: [number, number, string][] = [[0, 2.57, 'Un sonido en cada cosa que se mueve.'], [2.82, 4.45, 'Entra el título y suena.'], [4.7, 7.2, 'Este video es muy especial para mí.'], [7.45, 9.19, 'Empecé sola y con miedo.'], [9.44, 11.26, 'Hoy trabajo desde mi casa.'], [11.51, 13.79, 'Guarda este video para después.']];
const segs = SAY.map(([start, end, text], i) => ({ start: i ? start - 0.12 : 0, end: end + 0.12, text, keep: true, ...(i === 4 ? { trans: 'push', fx: 'punch' } : {}) }));
const el = (id: string, kind: string, from: number, to: number, anim: string, more: object = {}) => ({ id, kind, name: id, from, to, x: 50, y: 40, w: 60, anim, pop: true, text: 'Hola', ...more });
const DATA: Tables = {
  media_assets: [{ id: 'v1', filename: 'voz.mp4', project_name: 'Prueba', kind: 'video', drive_file_id: 'd1', duration_seconds: 14.1, width: 1080, height: 1920, transcript: { language: 'spanish', text: 'x', chunks: SAY.map(([start, end, text]) => ({ start, end, text })) } }],
  video_projects: [{ id: 'p1', updated_at: '2026-12-24T10:00:00Z', timeline: { montage: true, project: 'Prueba', items: [{ asset_id: 'v1', segments: segs }], headline: 'Cada cosa suena', fmtId: 'reels', els: [el('numero', 'card', 3, 4.6, 'stamp', { text: '01' }), el('escribe', 'card', 9.6, 11, 'type', { text: 'SONIDOS', y: 88 }), el('emocion', 'card', 5, 7, 'pop')], sfx: { on: true } } }],
  brand_notes: [{ id: 'n1', section: 'edicion', body: 'Subtítulos tranquilos' }]
};
const WORKER = `self.onmessage=(e)=>{postMessage({type:'working'});setTimeout(()=>postMessage({type:'done',out:{text:'hola que tal',chunks:[]}}),30)}`;

for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1280, 860]]) {
  test(`Montaje con sonidos, parte emocional, pedido y prueba de 10 segundos (${width})`, async ({ page, context }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    await context.route('https://mock.supabase.co/functions/v1/drive-auth', (r) => r.fulfill({ status: 200, headers: H, json: { access_token: 't', expires_in: 3600, scope: 'https://www.googleapis.com/auth/drive.file' } }));
    await context.route('https://www.googleapis.com/**', (r) => (r.request().url().includes('alt=media') ? r.fulfill({ status: 200, headers: { ...H, 'content-type': 'video/mp4' }, body: readFileSync('tests/media/voz.mp4') }) : r.fulfill({ status: 200, headers: H, json: { id: 'x', files: [] } })));
    await context.route(/whisper\.worker/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: WORKER }));
    const errs = watch(page);
    await context.addInitScript(() => localStorage.setItem('dc-drive-linked', '1'));
    await page.goto('/centro/montaje?p=Prueba');
    await page.getByRole('button', { name: /Seguir donde/ }).click();
    await page.locator('.desk-nav').getByText('Sonido', { exact: true }).click({ timeout: 60_000 });
    const list = page.locator('.sfx-list li');
    await expect(list.filter({ hasText: 'Cae «01»' })).toContainText(/completo y fuerte|dB más bajo/, { timeout: 30_000 });
    await expect(list.filter({ hasText: 'Se escribe «SONIDOS»' }).locator('select')).toHaveValue('tecla');
    await expect(list.filter({ hasText: 'Entra el título' }).locator('select')).toHaveValue('titulo');
    // La parte emocional queda limpia.
    await page.getByLabel('Empieza en').selectOption('Este video es muy especial para mí.');
    await page.getByLabel('Termina en').selectOption('Empecé sola y con miedo.');
    await expect(list.filter({ hasText: 'Aparece «Hola»' })).toContainText('Parte emocional');
    await expect(list.filter({ hasText: 'Cae «01»' })).not.toContainText('Parte emocional');
    await page.getByRole('button', { name: 'Revisar que mi voz se entienda' }).click();
    await expect(page.locator('.sfx-note')).toContainText('Tu voz se entiende igual', { timeout: 30_000 });
    if (process.env.SHOT) await page.locator('.sfx').screenshot({ path: `${process.env.SHOT}/sfx-${width}.png` });
    const [wav] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Guardar solo los sonidos' }).click()]);
    const w = readFileSync((await wav.path())!);
    expect(w.subarray(0, 4).toString()).toBe('RIFF');
    // Nada suena entre 5 y 9 segundos.
    for (let i = 44 + 5 * RATE * 2; i < 44 + 9 * RATE * 2; i += 2) if (w.readInt16LE(i)) throw new Error('Suena algo en la parte emocional');
    if (process.env.SHOT) writeFileSync(`${process.env.SHOT}/capa.wav`, w);
    // Todo cabe en la pantalla.
    for (const b of await page.locator('.sfx button, .sfx select').all()) { const x = (await b.boundingBox())!; expect(x.x + x.width).toBeLessThanOrEqual(width + 1); expect(x.height).toBeGreaterThanOrEqual(40); }
    await page.locator('.desk-nav').getByText('Pedir', { exact: true }).click();
    await page.getByText('Ver el pedido').click();
    await expect(page.locator('.brief')).toContainText('Ninguno en la parte emocional, de «Este video es muy especial para mí.» a «Empecé sola y con miedo.»');
    await expect(page.locator('.brief')).toContainText('Subtítulos tranquilos');
    await page.getByRole('button', { name: 'Lo que tapa Instagram' }).click();
    await page.waitForTimeout(400);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/pedir-${width}.png` });
    await page.getByRole('tab', { name: 'Exportar' }).click();
    await expect(page.getByText('Instagram va a tapar un texto')).toBeVisible();
    if (process.env.SHOT && width === 390) {
      await page.getByRole('button', { name: 'Prueba de 10 segundos' }).click();
      await expect(page.getByText('Prueba de los primeros 10 segundos.')).toBeVisible({ timeout: 140_000 });
      const get = async (name: string) => writeFileSync(`${process.env.SHOT}/${name}.mp4`, Buffer.from(await page.evaluate(async () => { const b = await (await fetch(document.querySelector<HTMLVideoElement>('video[controls]')!.src)).arrayBuffer(); let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); }), 'base64'));
      await get('prueba');
      await page.screenshot({ path: `${process.env.SHOT}/exportar.png` });
    }
    expect(errs).toEqual([]);
  });
}
