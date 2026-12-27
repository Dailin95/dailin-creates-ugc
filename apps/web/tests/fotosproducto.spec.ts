import { expect, test } from '@playwright/test';
import { sideOf } from '../src/lib/scriptSections';
import { fake, watch, type Cloud, type Tables } from './fake';

const T = 'Blowout: cómo darle volumen al frente';
const GUION = 'GUION\nSeparo esta parte y la dejo para el final.\nLa cepillo hacia atrás, no hacia los lados.\nLe doy calor en la raíz y la dejo enfriar un momento.\nY la suelto.\nEse es el volumen.';
const SIDE = `

POST
Mis productos para el cuidado de mi cabello, y los que sí me funcionan
Foto: Todos tus productos de pelo juntos
Caption: Mis productos de pelo.

CARRUSEL
Mis productos de pelo y en qué me ayuda cada uno
Foto: Todos tus productos de pelo juntos

Ultra Smoothing, la malva. Para el frizz: ayuda a que el pelo quede más suave y con más brillo.
Foto: Línea malva de Bare Anatomy

Damage Repair, la verde. Para el pelo maltratado: trae ceramidas y proteína de leche de coco.
Foto: Línea verde de Bare Anatomy

Guárdalo para cuando te toque comprar champú
Caption: En qué me ayuda cada uno.`;
type P = { touched: boolean; src: { pics?: Record<string, string>; side?: { shots?: unknown[] } }; pieces: { post: { slides: { bg: { fileId: string } }[] }; carousel: { slides: { script: string; layers: { fileId?: string }[] }[] }; captions: { post: string } } };
const pack = (c: Cloud) => JSON.parse([...c].find(([k]) => k.endsWith('paquetes/p1.json'))![1].body.toString()) as P;

test('«Foto:» no sale como texto y sabe en qué lámina va', () => {
  const s = sideOf(GUION + SIDE)!;
  expect(s.post).toBe('Mis productos para el cuidado de mi cabello, y los que sí me funcionan');
  expect(s.carousel).toHaveLength(4);
  expect(s.carousel.join()).not.toContain('Foto:');
  expect(s.shots!.map((x) => x.at)).toEqual([-1, 0, 1, 2]);
});

for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 900]] as const) {
  test(`el carrusel enseña sus productos (${name})`, async ({ page, context }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    const cloud: Cloud = new Map();
    const tables: Tables = {
      studio_pieces: [{ id: 'p1', title: T, hook: null, status: 'script', series_id: null, archived_at: null, project_name: null, final_asset_id: null, script: null }],
      scripts: [{ id: 's1', title: T, hook: 'El blowout se nota aquí, en el frente.', body: GUION, cta: null, language: 'es', created_at: '2026-12-20T10:00:00Z' }], resources: []
    };
    await fake(context, tables, cloud);
    const errs = watch(page);
    // Antes: el post salía del guion, y ella ya le había escogido un estilo.
    await page.goto('/centro/reutilizar?p=p1');
    await page.getByRole('group', { name: 'Versiones de Post' }).getByRole('button', { name: 'Tú y la cursiva' }).click();
    await expect.poll(() => pack(cloud).touched, { timeout: 30_000 }).toBe(true);
    tables.scripts[0].body = GUION + SIDE;
    await page.reload();
    await expect.poll(() => JSON.stringify(pack(cloud).pieces.post), { timeout: 30_000 }).toContain('cabello');
    expect(pack(cloud).pieces.captions.post).toBe('Mis productos de pelo.');
    expect(JSON.stringify(pack(cloud).pieces)).not.toContain('fdo:casa');
    await page.reload();
    await expect(page.getByText('Faltan 3 fotos tuyas')).toBeVisible({ timeout: 20_000 });
    for (const what of ['Todos tus productos de pelo juntos', 'Línea malva de Bare Anatomy', 'Línea verde de Bare Anatomy']) {
      await page.getByRole('button', { name: `Poner foto: ${what}` }).last().click();
      await page.locator('.ps input[type=file]').setInputFiles('tests/media/producto.jpg');
      await expect.poll(() => pack(cloud).src.pics?.[what], { timeout: 20_000 }).toBeTruthy();
      await expect(page.getByRole('button', { name: `Cambiar foto: ${what}` }).last()).toBeEnabled();
    }
    await expect(page.getByText('Con tus fotos')).toHaveCount(2);
    const p = pack(cloud);
    expect(p.pieces.post.slides[0].bg.fileId).toBe(p.src.pics!['Todos tus productos de pelo juntos']);
    expect(p.pieces.carousel.slides[1].layers.some((l) => l.fileId === p.src.pics!['Línea malva de Bare Anatomy'])).toBe(true);
    // Cambiar de estilo no pierde las fotos.
    await page.getByRole('group', { name: 'Versiones de Carrusel' }).getByRole('button', { name: 'Recortes' }).click();
    await expect.poll(() => pack(cloud).pieces.carousel.slides[2].layers.some((l) => l.fileId === p.src.pics!['Línea verde de Bare Anatomy'])).toBe(true);
    await page.getByRole('group', { name: 'Versiones de Carrusel' }).getByRole('button', { name: 'Tú y la cursiva' }).click();
    const out = await page.evaluate(() => [...document.querySelectorAll('.ps *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); }).length);
    expect(out).toBe(0);
    if (process.env.SHOT && width !== 820) {
      await page.waitForTimeout(1500);
      await page.locator('.po-post canvas').screenshot({ path: `${process.env.SHOT}/post-${width}.png` });
      if (width === 390) await page.locator('.ps').last().screenshot({ path: `${process.env.SHOT}/ps.png` });
      for (let i = 0; i < 4; i++) { await page.waitForTimeout(900); await page.locator('.cs-frame').first().screenshot({ path: `${process.env.SHOT}/car-${width}-${i}.png` }); if (i < 3) await page.getByRole('button', { name: 'Diapositiva siguiente' }).click(); }
    }
    expect(errs).toEqual([]);
  });
}
