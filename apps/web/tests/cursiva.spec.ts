import { expect, test } from '@playwright/test';
import { fake, watch, type Cloud } from './fake';

const BODY = 'GUION\nYo no soy influencer. Yo soy yo, en mi casa, con mi rutina.\nApliqué a más de quince trabajos.\nUnos me dijeron que no.\n\nPOST\nNo hace falta ser famosa para empezar.\n\nCARRUSEL\nLo que aprendí este mes\n\nGuarda tus ideas en un solo lugar\n\n¿Cuál te sirve?';
const piece = (id: string, title: string) => ({ id, title, hook: 'Una marca me dijo que sí. Y yo casi no tengo seguidores.', status: 'script', series_id: null, archived_at: null, project_name: null, final_asset_id: null, script: null });
const script = (id: string, title: string) => ({ id, title, hook: 'Una marca me dijo que sí. Y yo casi no tengo seguidores.', body: BODY, cta: '¿Te voy contando?', language: 'es', created_at: '2026-12-20T10:00:00Z', updated_at: '2026-12-20T10:00:00Z' });
type L = { type: string; text?: string; font?: string; role?: string };
type D = { slides: { layers: L[] }[]; touched?: boolean };
type P = { title: string; cur?: boolean; feed?: boolean; car?: string; pieces: Record<'reel' | 'post' | 'carousel' | 'stories', D> };
const packs = (cloud: Cloud) => [...cloud].filter(([k]) => /paquetes\/[^/]+\.json$/.test(k)).map(([, v]) => JSON.parse(v.body.toString()) as P);
const keys = (d: D) => d.slides[0].layers.filter((l) => l.role === 'title' && l.font === 'feed').map((l) => l.text);

test('todo sale en «Feed concept», con el título en cursiva; lo editado a mano y Red Mile Deli no cambian', async ({ page, context }) => {
  const cloud: Cloud = new Map();
  await fake(context, { studio_pieces: [piece('p1', 'Sin seguidores'), piece('p2', 'Red Mile Deli · La orden')], scripts: [script('s1', 'Sin seguidores'), script('s2', 'Red Mile Deli · La orden')] }, cloud);
  const errs = watch(page);
  await page.goto('/centro/reutilizar');
  await expect.poll(() => packs(cloud).length, { timeout: 30_000 }).toBe(2);
  const mine = () => packs(cloud).find((p) => p.title === 'Sin seguidores')!;
  expect(mine().feed).toBe(true);
  expect(mine().car).toBe('feed');
  expect(keys(mine().pieces.reel)).toContain('Una marca me dijo que sí. Y yo casi no tengo seguidores.');
  const truck = packs(cloud).find((p) => p.title.startsWith('Red Mile'))!;
  expect(JSON.stringify(truck.pieces.reel)).toContain('barlow');

  // Un paquete de antes estrena el estilo, menos la pieza que ella editó.
  const key = [...cloud.keys()].find((k) => k.endsWith('p1.json'))!;
  const old = JSON.parse(cloud.get(key)!.body.toString()) as P;
  delete old.feed;
  old.car = 'limpio';
  const plain = { type: 'text', text: 'Lo mío', font: 'anton', role: 'title' };
  for (const d of [old.pieces.reel, old.pieces.post]) d.slides[0].layers = [{ ...d.slides[0].layers[0], ...plain }];
  old.pieces.post.touched = true;
  cloud.set(key, { body: Buffer.from(JSON.stringify(old)), at: new Date().toISOString() });
  await page.reload();
  await expect.poll(() => mine().feed, { timeout: 30_000 }).toBe(true);
  expect(keys(mine().pieces.reel)).toContain('Una marca me dijo que sí. Y yo casi no tengo seguidores.');
  expect(mine().pieces.post.slides[0].layers[0].text).toBe('Lo mío');
  expect(mine().car).toBe('feed');
  expect(errs).toEqual([]);
});

test('cada nicho sale en su papel, sin stickers y con tu estrella', async ({ page, context }) => {
  const cloud: Cloud = new Map();
  const all: [string, string][] = [['Blowout en casa', '#F1E7D8'], ['Limpiador facial para piel con acné', '#A9C8EA'], ['Tres perfumes de mi colección', '#F1E7D8'], ['Mi app para editar videos', '#A9C8EA']];
  await fake(context, { studio_pieces: all.map(([t], i) => piece(`n${i}`, t)), scripts: all.map(([t], i) => script(`g${i}`, t)) }, cloud);
  await page.goto('/centro/reutilizar');
  await expect.poll(() => packs(cloud).length, { timeout: 30_000 }).toBe(all.length);
  for (const [t, color] of all) {
    const p = packs(cloud).find((x) => x.title === t)! as unknown as { pieces: Record<string, { slides: { bg: { color: string }; layers: { id: string; type: string }[] }[] }> };
    const s = p.pieces.reel.slides[0];
    expect(s.bg.color, t).toBe(color);
    expect(s.layers.some((l) => l.id.startsWith('firma-')), t).toBe(true);
  }
});

for (const width of [320, 390, 820, 1280]) test(`el estilo se elige en el editor a ${width}`, async ({ page, context }) => {
  await fake(context, {}, new Map());
  const errs = watch(page);
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/centro/portadas');
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errs).toEqual([]);
});
