import { expect, test } from '@playwright/test';
import { fake, watch, type Cloud } from './fake';

const LINES = ['Así es como le di personalidad a un negocio que ni siquiera existe.', 'Quería que Red Mile Deli tuviera ese estilo de food truck americano, con colores llamativos, fotografías que te dieran hambre y una identidad que pudieras reconocer fácilmente.', 'No quería que pareciera otra página genérica creada con inteligencia artificial.', 'Quería que cada fotografía, cada empaque y cada detalle parecieran parte de la misma marca.', 'Y esta es una de mis partes favoritas de crear.'];
const BODY = `GUION\n${LINES.join('\n\n')}`;
const piece = (id: string, title: string) => ({ id, title, hook: null, status: 'script', series_id: null, archived_at: null, project_name: null, final_asset_id: null, script: null });
const script = (id: string, title: string) => ({ id, title, hook: null, body: BODY, cta: null, language: 'es', created_at: '2026-12-20T10:00:00Z', updated_at: '2026-12-20T10:00:00Z' });
type L = { type: string; kind?: string; text?: string; bg?: string; x: number; y: number; fx?: { in: string; at?: number } };
type S = { id: string; secs: number; layers: L[] };
type P = { title: string; cine?: boolean; scenes: { who: string; say: string; secs: number; slide?: string; more?: string[] }[]; pieces: { clips: { slides: S[]; touched?: boolean } } };
const packs = (cloud: Cloud) => [...cloud].filter(([k]) => /paquetes\/[^/]+\.json$/.test(k)).map(([, v]) => JSON.parse(v.body.toString()) as P);

test('las tomas animadas llevan la edición nueva y las de antes la estrenan, menos las que ella editó', async ({ page, context }) => {
  const cloud: Cloud = new Map();
  const [A, B] = ['Red Mile Deli · La identidad visual', 'Red Mile Deli · Otra'];
  await fake(context, { studio_pieces: [piece('p1', A), piece('p2', B)], scripts: [script('s1', A), script('s2', B)] }, cloud);
  const errs = watch(page);
  await page.goto('/centro/reutilizar');
  await expect.poll(() => packs(cloud).filter((p) => p.cine).length, { timeout: 30_000 }).toBe(2);
  const p = packs(cloud).find((x) => x.title === A)!;
  const anim = p.scenes.filter((x) => x.who === 'anim');
  expect(anim.length).toBeGreaterThan(1);
  const all = new Map(p.pieces.clips.slides.map((s) => [s.id, s]));
  const flat = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  for (const x of anim) {
    const parts = [x.slide!, ...(x.more ?? [])].map((id) => all.get(id)!);
    // Dice la frase entera, en orden, y ningún golpe se alarga más de la cuenta.
    expect(flat(parts.flatMap((s) => s.layers.filter((l) => l.type === 'text').map((l) => l.text)).join(' '))).toBe(flat(x.say));
    for (const s of parts) {
      expect(s.layers.some((l) => l.kind === 'rect' || (l.type === 'text' && l.bg !== 'none'))).toBe(false);
      for (const l of s.layers.filter((y) => y.type === 'text')) {
        expect(l.fx!.at!).toBeLessThan(s.secs - 0.3);
        expect(l.y).toBeLessThan(80);
      }
    }
  }
  expect(anim.some((x) => x.more?.length)).toBe(true);

  // Dos paquetes de antes: uno sin tocar y otro editado a mano.
  for (const [id, touched] of [['p1', false], ['p2', true]] as const) {
    const key = [...cloud.keys()].find((k) => k.endsWith(`${id}.json`))!;
    const old = JSON.parse(cloud.get(key)!.body.toString()) as P;
    delete old.cine;
    for (const x of old.scenes) delete x.more;
    old.pieces.clips.slides = anim.map((_, i) => ({ ...old.pieces.clips.slides[i], layers: [{ type: 'text', text: 'Lo de antes', x: 50, y: 50 }] }));
    old.scenes.filter((x) => x.who === 'anim').forEach((x, i) => { x.slide = old.pieces.clips.slides[i].id; });
    old.pieces.clips.touched = touched;
    cloud.set(key, { body: Buffer.from(JSON.stringify(old)), at: new Date().toISOString() });
  }
  await page.reload();
  await expect.poll(() => packs(cloud).find((x) => x.title === A)!.cine, { timeout: 30_000 }).toBe(true);
  expect(JSON.stringify(packs(cloud).find((x) => x.title === A)!.pieces.clips)).not.toContain('Lo de antes');
  expect(JSON.stringify(packs(cloud).find((x) => x.title === B)!.pieces.clips)).toContain('Lo de antes');
  expect(errs).toEqual([]);
});

test('una toma que habla de algo real espera la foto de Dailin y nunca sale con una casa', async ({ page, context }) => {
  const cloud: Cloud = new Map([[`${'00000000-0000-0000-0000-000000000001'}/fondos/casa-invierno__entrada.webp`, { body: Buffer.from('x'), at: '2026-12-20T10:00:00Z' }]]);
  const T = 'Wynwood';
  const body = `GUION\nYo no sé qué tiene Wynwood, pero te quieres quedar.\n\nVas por una calle y hay color. Doblas la esquina, y hay más.\n\nLas paredes, las puertas, hasta lo que normalmente ni miras.\n\nSi vienes a Miami, date una vuelta por aquí.`;
  await fake(context, { studio_pieces: [piece('p1', T)], scripts: [{ ...script('s1', T), body }] }, cloud);
  const errs = watch(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/centro/reutilizar');
  await expect.poll(() => packs(cloud).filter((p) => p.cine).length, { timeout: 30_000 }).toBe(1);
  type N = { need?: { what: string }; pic?: string; slide?: string };
  const waits = () => (packs(cloud)[0].scenes as N[]).filter((x) => x.need);
  expect(waits().map((x) => x.need!.what.slice(0, 22))).toEqual(['Foto de una calle con ', 'Foto de una pared o un']);
  expect(waits().every((x) => !x.slide)).toBe(true);
  expect(JSON.stringify(packs(cloud)[0].pieces.clips ?? '')).not.toContain('fdo:casa');

  await page.goto('/centro/reutilizar?p=p1&v=todo');
  await expect(page.getByText('Falta tu foto')).toHaveCount(2, { timeout: 20_000 });
  await expect(page.getByText('Foto de una calle con color, sacada de tu video de Wynwood.')).toBeVisible();
  await page.getByRole('button', { name: 'Poner la foto' }).first().click();
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 90; c.height = 160; c.getContext('2d')!.fillRect(0, 0, 90, 160); return c.toDataURL('image/png').split(',')[1]; });
  await page.locator('.rp input[type=file]').setInputFiles({ name: 'calle.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.getByText('Falta tu foto')).toHaveCount(1, { timeout: 20_000 });
  const done = (packs(cloud)[0].scenes as N[]).find((x) => x.pic)!;
  expect(JSON.stringify(packs(cloud)[0].pieces.clips)).toContain(done.pic!);
  expect(done.slide).toBeTruthy();
  await page.getByRole('button', { name: 'Hacerla solo con letras' }).click();
  await expect(page.getByText('Falta tu foto')).toHaveCount(0, { timeout: 20_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errs).toEqual([]);
});
