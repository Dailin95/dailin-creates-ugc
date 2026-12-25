import { expect, test } from '@playwright/test';
import { fake, watch, type Cloud } from './fake';

const BODY = 'GUION\nYo no soy influencer. Yo soy yo, en mi casa, con mi teléfono.\nApliqué a más de quince trabajos.\nUnos me dijeron que no.\nY de pronto, una me dijo que sí.\n\nPOST\nUGC no es ser famosa. Es hacer el video que la marca necesita.\nCaption: Texto del post\n\nCARRUSEL\n¿Qué hace una marca con tu video?\n\nTú lo grabas y se lo entregas. Muchas veces ni siquiera va en tu cuenta.\n\nEllos lo ponen en sus redes, en su página o en un anuncio.\n\n¿Qué tienes en tu casa para tu primera muestra?\nCaption: Texto del carrusel';
const piece = (id: string, title: string) => ({ id, title, hook: 'Una marca me dijo que sí. Y yo casi no tengo seguidores.', status: 'script', series_id: null, archived_at: null, project_name: null, final_asset_id: null, script: null });
const script = (id: string, title: string) => ({ id, title, hook: 'Una marca me dijo que sí. Y yo casi no tengo seguidores.', body: BODY, cta: '¿Te voy contando?', language: 'es', created_at: '2026-12-20T10:00:00Z', updated_at: '2026-12-20T10:00:00Z' });
type L = { id: string; type: string; color?: string; text?: string };
type D = { slides: { layers: L[] }[]; touched?: boolean };
type P = { title: string; firma?: boolean; pieces: Record<'reel' | 'post' | 'carousel' | 'stories', D> };
const packs = (cloud: Cloud) => [...cloud].filter(([k]) => /paquetes\/[^/]+\.json$/.test(k)).map(([, v]) => JSON.parse(v.body.toString()) as P);
const stars = (d: D, i = 0) => d.slides.at(i)!.layers.filter((l) => l.id.startsWith('firma-a-')).length;

test('la estrella y el rosa salen solos en lo suyo, no en Red Mile Deli ni en lo editado a mano', async ({ page, context }) => {
  const cloud: Cloud = new Map();
  await fake(context, { studio_pieces: [piece('p1', 'Sin seguidores'), piece('p2', 'Red Mile Deli · La orden')], scripts: [script('s1', 'Sin seguidores'), script('s2', 'Red Mile Deli · La orden')] }, cloud);
  const errs = watch(page);
  await page.goto('/centro/reutilizar');
  await expect.poll(() => packs(cloud).length, { timeout: 30_000 }).toBe(2);
  const mine = packs(cloud).find((p) => p.title === 'Sin seguidores')!;
  for (const k of ['reel', 'post', 'carousel', 'stories'] as const) expect(stars(mine.pieces[k]), k).toBe(1);
  expect(stars(mine.pieces.carousel, -1)).toBe(1);
  expect(stars(mine.pieces.carousel, 1)).toBe(0);
  expect(JSON.stringify(mine.pieces)).not.toMatch(/\bmira\b/i);
  expect(JSON.stringify(packs(cloud).find((p) => p.title.startsWith('Red Mile'))!.pieces)).not.toContain('firma-');

  // Un paquete de antes estrena la firma; la pieza que ella editó se queda igual.
  const key = [...cloud.keys()].find((k) => k.endsWith('p1.json'))!;
  const old = JSON.parse(cloud.get(key)!.body.toString()) as P;
  delete old.firma;
  for (const d of Object.values(old.pieces)) if (d.slides) d.slides.forEach((s) => (s.layers = s.layers.filter((l) => !l.id.startsWith('firma-'))));
  old.pieces.post.touched = true;
  cloud.set(key, { body: Buffer.from(JSON.stringify(old)), at: new Date().toISOString() });
  await page.reload();
  await expect.poll(() => packs(cloud).find((p) => p.title === 'Sin seguidores')?.firma, { timeout: 30_000 }).toBe(true);
  const now = packs(cloud).find((p) => p.title === 'Sin seguidores')!;
  expect(stars(now.pieces.reel)).toBe(1);
  expect(stars(now.pieces.post)).toBe(0);
  if (process.env.SHOT) {
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.goto('/centro/reutilizar?p=p1');
    await page.waitForTimeout(6000);
    await page.screenshot({ path: `${process.env.SHOT}/firma.png`, fullPage: true });
  }
  expect(errs).toEqual([]);
});
