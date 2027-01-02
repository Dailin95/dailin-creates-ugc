import { expect, test } from '@playwright/test';
import { sideOf } from '../src/lib/scriptSections';
import { fake, watch, type Cloud, type Tables } from './fake';

const HEAD = 'GUION\nTe enseño la textura de cerca.\nParece crema batida.\nLa uso en la ducha.\n\nPOST\nEspuma de ducha con textura de crema batida\nFoto: Tú con la espuma\nCaption: La compré yo.\n\n';
const COLOR = `${HEAD}CARRUSEL\nEstilo: Historia de color\nFoto: Portada: las nueve fotos en 3×3\n\nFoto: La jabonera\n\nFoto: La galleta\n\nFoto: La sombra\nCaption: Nueve fotos en mi casa.`;

test('«Historia de color» pide nueve fotos y no lleva texto; «Feed concept» se reconoce', () => {
  const s = sideOf(COLOR)!;
  expect(s.color).toBe(true);
  expect(s.carousel).toEqual([]);
  expect(s.carouselCaption).toBe('Nueve fotos en mi casa.');
  expect(s.shots!.filter((x) => x.at >= 0)).toHaveLength(9);
  expect(s.shots!.filter((x) => x.at > 0).map((x) => x.what)).toEqual(['La jabonera', 'La galleta', 'La sombra']);
  expect(sideOf(`${HEAD}CARRUSEL\nEstilo: Feed concept\nUna\n\nDos\n\nTres`)!.look).toBe('feed');
});

type Img = { type: string; fileId?: string; id: string };
type P = { pieces: { carousel: { slides: { bg: { color: string }; layers: Img[] }[] }; captions: { carousel: string } } };
for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 900]] as const) {
  test(`una historia de color se llena con sus fotos (${name})`, async ({ page, context }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    const cloud: Cloud = new Map();
    const T = 'Espuma de ducha: textura';
    const tables: Tables = {
      studio_pieces: [{ id: 'p1', title: T, hook: null, status: 'script', series_id: null, archived_at: null, project_name: null, final_asset_id: null, script: null }],
      scripts: [{ id: 's1', title: T, hook: 'Parece postre', body: COLOR, cta: null, language: 'es', created_at: '2027-01-01T10:00:00Z' }], resources: []
    };
    await fake(context, tables, cloud);
    const errs = watch(page);
    const pack = () => JSON.parse([...cloud].find(([k]) => k.endsWith('paquetes/p1.json'))![1].body.toString()) as P;
    await page.goto('/centro/reutilizar?p=p1');
    await expect(page.getByText('Faltan 9 fotos tuyas')).toBeVisible({ timeout: 30_000 });
    // Portada con nueve lugares y tres fotos en grande, sin una sola letra ni estrella.
    const car = () => pack().pieces.carousel.slides;
    expect(car().map((s) => s.layers.length)).toEqual([9, 1, 1, 1]);
    expect(car().every((s) => s.layers.every((l) => l.type === 'img'))).toBe(true);
    await page.getByRole('button', { name: 'Poner foto: La jabonera' }).click();
    await page.locator('.ps input[type=file]').setInputFiles('tests/media/producto.jpg');
    // La misma foto sale en la portada y en grande.
    await expect.poll(() => car().map((s) => s.layers.filter((l) => l.fileId).length), { timeout: 20_000 }).toEqual([1, 1, 0, 0]);
    const out = await page.evaluate(() => [...document.querySelectorAll('.ps *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); }).length);
    expect(out).toBe(0);
    expect(errs).toEqual([]);
  });
}
