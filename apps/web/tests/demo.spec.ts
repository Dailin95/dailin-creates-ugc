import { expect, test } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { fake, watch, type Tables } from './fake';
import { autoTitle, demoRuns, phoneBox, screenTitles, scriptTitles, tapFrom, titleParts } from '../src/lib/demo';
import { planScreen } from '../src/lib/screencuts';
import { segLen, type Seg } from '../src/lib/segments';

const seg = (start: number, end: number, more: Partial<Seg> = {}): Seg => ({ start, end, text: '', keep: true, ...more });

test('títulos: del guion, de lo que dice y lo grande en mayúsculas', () => {
  expect(scriptTitles('EDICIÓN\nTítulos: toma por TOMA · edita POR MÍ · solo PÍDELO.\nZoom')).toEqual(['toma por TOMA', 'edita POR MÍ', 'solo PÍDELO']);
  expect(scriptTitles('sin nada')).toEqual([]);
  expect(titleParts('edita POR MÍ')).toEqual({ small: 'edita', big: 'POR MÍ' });
  expect(titleParts('tus letras')).toEqual({ small: 'tus', big: 'LETRAS' });
  expect(titleParts('CONFIGURACIÓN')).toEqual({ small: '', big: 'CONFIGURACIÓN' });
  expect(autoTitle('Quita silencios. Y nunca falla.')).toBe('y NUNCA');
  expect(autoTitle('')).toBe('');
  expect(screenTitles(['toma por TOMA', 'edita POR MÍ'], 'Editar un video toma por toma… cansa. Hoy te enseño mi editor.')).toEqual(['edita POR MÍ']);
});

test('la grabación: en orden, sin esperas largas y con una toma por pantalla', () => {
  // 0-2 s se mueve, 2-7 s quieta, a los 8 s cambia la pantalla, hasta 12 s.
  const diff = Array.from({ length: 60 }, (_, i) => (i >= 10 && i < 35 ? 0 : i === 40 ? 0.4 : 0.02));
  const s = planScreen(diff, 12);
  expect(s[0].start).toBe(0);
  expect(s[s.length - 1].end).toBe(12);
  s.forEach((x, i) => { expect(x.end).toBeGreaterThan(x.start); if (i) expect(x.start).toBeGreaterThanOrEqual(s[i - 1].end); });
  expect(s.reduce((a, x) => a + segLen(x), 0)).toBeCloseTo(12 - 5 + 1.8, 1);
  expect(s.some((x) => x.start === 8)).toBe(true);
  expect(planScreen([], 3)).toEqual([seg(0, 3)]);
});

test('el botón que se toca nunca queda bajo el caption, los botones ni el título', () => {
  for (const x of [0.05, 0.3, 0.5, 0.9, 0.95]) for (const y of [0.06, 0.3, 0.6, 0.97]) for (const [w, h] of [[1180, 2556], [1640, 2360], [1920, 1080]]) {
    const d = { since: 5, run: 0, taps: [{ x, y, at: 5 }] };
    const b = phoneBox(1080, 1920, { w, h }, d, 5);
    const px = b.x + x * b.w;
    const py = b.y + y * b.h;
    expect(px).toBeGreaterThan(20);
    expect(px).toBeLessThan(950);
    expect(py).toBeGreaterThan(1920 * 0.3);
    expect(py).toBeLessThan(1536);
    const back = tapFrom(b, px, py)!;
    expect(back.x).toBeCloseTo(x, 2);
    expect(back.y).toBeCloseTo(y, 2);
  }
  // Fuera del zoom vuelve a su tamaño y deja libre el lugar del título.
  const far = phoneBox(1080, 1920, { w: 1180, h: 2556 }, { since: 9, run: 0, taps: [{ x: 0.5, y: 0.5, at: 2 }] }, 9);
  expect(far.w).toBeCloseTo(702, 0);
  expect(far.y).toBeGreaterThan(480);
  // El toque cuenta con la velocidad de su toma.
  expect(demoRuns([{ kind: 'talk', segs: [seg(0, 2)] }, { kind: 'screen', segs: [seg(1, 5, { speed: 2, taps: [{ x: 0.5, y: 0.5, at: 3 }] }), seg(6, 7)] }])).toEqual([{ from: 2, to: 5, taps: [{ x: 0.5, y: 0.5, at: 3 }] }]);
});

const TAKE = process.env.TAKE ?? 'tests/media/voz.mp4';
const SCREEN = process.env.SCREEN ?? 'tests/media/pantalla.mp4';
const chunks = [{ start: 0.2, end: 1.6, text: 'Editar un video toma por toma cansa.' }, { start: 1.8, end: 3.2, text: 'Hoy te enseño mi editor.' }];
const clip = (id: string, more: object) => ({ id, filename: `${id}.mp4`, project_name: 'Mi editor', kind: 'video', drive_file_id: id, width: 1080, height: 1920, ...more });
const DATA: Tables = {
  media_assets: [
    clip('gancho', { duration_seconds: 3.4, clip_type: 'hablando', transcript: { language: 'spanish', text: 'x', chunks } }),
    clip('pantalla', { duration_seconds: 12.93, clip_type: 'pantalla', width: 1180, height: 2556, transcript: null }),
    clip('cierre', { duration_seconds: 3.4, clip_type: 'hablando', transcript: { language: 'spanish', text: 'x', chunks: [{ start: 0.2, end: 2.6, text: '¿Qué probarías tú primero?' }] } })
  ],
  studio_pieces: [{ id: 'p', title: 'Mi editor por dentro', project_name: 'Mi editor', status: 'edit', hook: 'Editar cansa', hooks_alt: null, cover_text: null, script: 'GUION\nEditar un video toma por toma cansa.\n\nEDICIÓN\nTítulos: toma por TOMA · edita POR MÍ · en VIVO · solo PÍDELO · con SONIDO · tus LETRAS' }]
};

for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1280, 860]]) {
  test(`Montaje arma una demo en pantalla y se acerca a un botón (${width})`, async ({ page, context }) => {
    test.setTimeout(process.env.SHOT ? 1_100_000 : 120_000);
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    await context.route('https://mock.supabase.co/functions/v1/drive-auth', (r) => r.fulfill({ status: 200, headers: H, json: { access_token: 't', expires_in: 3600, scope: 'https://www.googleapis.com/auth/drive.file' } }));
    await context.route('https://www.googleapis.com/**', (r) => (r.request().url().includes('alt=media') ? r.fulfill({ status: 200, headers: { ...H, 'content-type': 'video/mp4' }, body: readFileSync(r.request().url().includes('/pantalla') ? SCREEN : TAKE) }) : r.fulfill({ status: 200, headers: H, json: { id: 'x', files: [] } })));
    const errs = watch(page);
    await context.addInitScript(() => localStorage.setItem('dc-drive-linked', '1'));
    await page.goto('/centro/montaje?p=Mi%20editor');
    await page.getByRole('button', { name: /Editar por mí \(/ }).click();
    await page.locator('.desk-nav').waitFor({ timeout: 90_000 });
    const nav = (t: string) => page.locator('.desk-nav').getByText(t, { exact: true }).click();
    await nav('Estilo');
    await expect(page.getByText('dc-demo-pantalla')).toBeVisible();
    await expect(page.getByLabel('Diseño del cuadro')).toHaveValue('demo');
    await nav('Tomas');
    // La primera toma de la pantalla estrena el primer título del guion que no se dice en cámara.
    const tiles = page.locator('.shot-tile:not(.out)');
    const title = page.getByLabel('Escribe en MAYÚSCULAS lo que va grande');
    await tiles.nth(0).click();
    await expect(title).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Acercar a un botón' })).toHaveCount(0);
    let n = 0;
    for (; n < (await tiles.count()); n++) { await tiles.nth(n).click(); await expect(tiles.nth(n)).toHaveAttribute('aria-pressed', 'true'); if (await page.getByRole('button', { name: 'Acercar a un botón' }).count()) break; }
    await expect(title).toHaveValue('edita POR MÍ');
    await page.getByRole('group', { name: 'Títulos de tu guion' }).getByText('con SONIDO').click();
    await expect(title).toHaveValue('con SONIDO');
    await title.fill('edita POR MÍ');
    // Zoom: usa el botón y toca dentro del iPhone.
    const cv = page.locator('.sp-frame canvas');
    const paint = () => cv.evaluate((c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(0, c.height * 0.4, c.width, 4).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * (1 + (i % 7)); return s; });
    await page.waitForTimeout(700);
    const before = await paint();
    await page.getByRole('button', { name: 'Acercar a un botón' }).click();
    await expect(page.getByText('Ahora toca ese botón en el video de arriba.')).toBeVisible();
    const b = (await cv.boundingBox())!;
    // Afuera no cuenta.
    await cv.click({ position: { x: 3, y: b.height * 0.5 } });
    await expect(page.getByText('Toca dentro del iPhone.')).toBeVisible();
    await cv.click({ position: { x: b.width * 0.42, y: b.height * 0.7 } });
    await expect(page.getByRole('button', { name: 'Quitar el zoom' })).toBeVisible();
    await expect.poll(paint, { timeout: 8000 }).not.toBe(before);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/demo-${width}.png` });
    for (const x of await page.locator('.shot-titles button').all()) { const q = (await x.boundingBox())!; expect(q.x + q.width).toBeLessThanOrEqual(width + 1); expect(q.height).toBeGreaterThanOrEqual(40); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    await nav('Sonido');
    const list = page.locator('.sfx-list li');
    await expect(list.filter({ hasText: 'Sube el iPhone' }).locator('select')).toHaveValue('titulo');
    await expect(list.filter({ hasText: 'Tocas el botón' }).locator('select')).toHaveValue('clic');
    await expect(list.filter({ hasText: 'Se acerca al botón' }).locator('select')).toHaveValue('zoom');
    // «Pantalla dividida» sigue a mano.
    await nav('Estilo');
    await page.getByLabel('Diseño del cuadro').selectOption('split');
    await page.waitForTimeout(300);
    await page.getByLabel('Diseño del cuadro').selectOption('demo');
    if (process.env.SHOT && width === 390 && process.env.FULL) {
      await page.getByRole('tab', { name: 'Exportar' }).click();
      await page.getByLabel('Revisar que mi voz se entienda antes de exportar').uncheck().catch(() => undefined);
      await page.getByRole('button', { name: 'Exportar video (MP4)' }).click();
      await page.locator('video[controls]').waitFor({ timeout: 1_000_000 });
      writeFileSync(`${process.env.SHOT}/demo.mp4`, Buffer.from(await page.evaluate(async () => { const x = await (await fetch(document.querySelector<HTMLVideoElement>('video[controls]')!.src)).arrayBuffer(); let s = ''; for (const c of new Uint8Array(x)) s += String.fromCharCode(c); return btoa(s); }), 'base64'));
    }
    expect(errs).toEqual([]);
  });
}
