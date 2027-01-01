import { expect, test } from '@playwright/test';
import { fake, watch } from './fake';

const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const items = Array.from({ length: 12 }, (_, i) => ({ id: `f${i}`, img: px, alt: `Referencia ${i + 1}`, title: `Foto de prueba número ${i + 1}`, text: 'Una frase de prueba con lo que va en la foto.' }));
const data = {
  title: 'estilo de prueba', tag: '[ una etiqueta ]', intro: ['Primer párrafo.'],
  tones: ['Crema', 'Arena', 'Castaño', 'Sol', 'Rosa'].map((name) => ({ name, use: 'Para probar', color: '#f6eee1' })),
  repeats: { title: 'lo que se repite', items: [{ name: 'Luz', text: 'De ventana.' }] },
  letter: { title: 'tu letra', text: ['Grande.'], img: px, alt: 'Ejemplo' }, shots: { title: 'tus fotos', text: 'Hazlas con sol.', items }
};

for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1280, 850]] as const) {
  test(`ADN visual en ${width}: se ve, cabe y guarda lo hecho`, async ({ page, context }, info) => {
    await page.setViewportSize({ width, height });
    await fake(context, { visual_dna: [{ data, done: ['f0'] }] });
    const errs = watch(page);
    await page.goto('/centro/adn');
    await expect(page.getByRole('heading', { name: 'estilo de prueba' })).toBeVisible();
    await expect(page.locator('.adn-feed img')).toHaveCount(12);
    await expect(page.locator('.adn-count')).toHaveText('Llevas 1 de 12.');
    const out = await page.locator('.adn *').evaluateAll((l) => l.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.className || e.tagName));
    expect(out).toEqual([]);
    const sent = page.waitForRequest((q) => q.method() === 'PATCH' && q.url().includes('visual_dna'));
    await page.getByLabel('Ya la hice: Foto de prueba número 2', { exact: true }).check();
    expect((await sent).postDataJSON().done).toEqual(['f0', 'f1']);
    await expect(page.locator('.adn-count')).toHaveText('Llevas 2 de 12.');
    await page.screenshot({ path: info.outputPath('adn.png'), fullPage: true });
    expect(errs).toEqual([]);
  });
}

test('ADN visual vacío lo dice', async ({ page, context }) => {
  await fake(context);
  await page.goto('/centro/adn');
  await expect(page.getByText('Todavía no tienes tu ADN visual guardado.')).toBeVisible();
});
