import { expect, test } from '@playwright/test';
import { fake, watch } from './fake';

const BODY = 'GUION\nYo tenía ideas por todos lados. Así que me hice mi propia app.\nUna idea entra aquí, pasa a guion, la grabo y la publico.\n\nPOST\nMi app edita un video sola\nCaption: Texto del post\n\nCARRUSEL\nMi app edita el video sola, yo solo apruebo\n\nEntra el clip. La app busca el mejor pedacito de cada toma.\n\nLo que hace por mí:\nCorta los silencios\nPone los subtítulos\nElige la portada\n\n¿Qué app te hace falta a ti?\nCaption: Texto del carrusel';
const DATA = { scripts: [{ id: 's1', title: 'Mi app edita un video', hook: 'Vamos a ver si mi app edita mejor que yo.', body: BODY, cta: '¿Quién ganó?', language: 'es' }] };
const SHOT = process.env.SHOT;

for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`iPhone en el editor: foto, color, tamaño y fondo (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, {});
    const errs = watch(page);
    await page.goto('/centro/portadas');
    await page.getByRole('navigation', { name: 'Herramientas' }).getByRole('button', { name: /iPhone/ }).click();
    if (SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOT}/ip-tool-${width}.png`, fullPage: true }); }
    await page.getByRole('button', { name: 'Papel rosa' }).click();
    await page.getByRole('button', { name: 'Entero' }).click();
    const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 585; c.height = 1266; const g = c.getContext('2d')!; g.fillStyle = '#EAF2FF'; g.fillRect(0, 0, 585, 1266); g.fillStyle = '#121A3E'; g.font = '700 60px sans-serif'; g.fillText('Mi estudio', 50, 200); ['#FF7DB4', '#7FAEE0', '#FFD84D'].forEach((x, i) => { g.fillStyle = x; g.fillRect(50, 280 + i * 280, 485, 240); }); return c.toDataURL('image/png').split(',')[1]; });
    await page.locator('.ds-panel input[type=file]').first().setInputFiles({ name: 'captura.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    // La captura recién subida entra en la pantalla del iPhone elegido, no suelta en el lienzo.
    await expect(page.getByText('Lo que se ve en la pantalla')).toBeVisible();
    const range = page.locator('.rg', { hasText: 'Tamaño' }).locator('input');
    await range.fill('64');
    await expect(range).toHaveValue('64');
    const pink = page.locator('.ds-panel').getByRole('button', { name: 'Rosa', exact: true });
    await pink.click();
    await expect(pink).toHaveAttribute('aria-pressed', 'true');
    const out = await page.evaluate(() => [...document.querySelectorAll('.ds-panel *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && !e.closest('.ds-row') && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.className || e.textContent));
    expect(out).toEqual([]);
    if (SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOT}/ip-edit-${width}.png`, fullPage: true }); }
    const saved = await page.evaluate(() => JSON.parse(Object.entries(localStorage).find(([k]) => k.startsWith('dc_design_v1_'))![1]));
    const l = saved.slides[0].layers.filter((x: { shape?: string }) => x.shape === 'phone');
    expect(l).toHaveLength(1);
    expect([l[0].w, l[0].borderColor, Boolean(l[0].fileId), saved.slides[0].bg.pattern]).toEqual([64, '#F7A9C8', true, 'paper']);
    expect(errs).toEqual([]);
  });
}
test('un post de tech nace con su pantalla de iPhone', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await fake(context, DATA);
  const errs = watch(page);
  await page.goto('/centro/reutilizar');
  await page.getByText('Hacer uno a mano').click();
    await page.getByLabel('Usar un guion que ya tengo').selectOption('s1');
  await page.getByRole('button', { name: 'Crear post y carrusel' }).click();
  const vers = page.getByRole('group', { name: 'Versiones de Carrusel' }).getByRole('button');
  await expect(vers.filter({ hasText: 'Pantalla de iPhone' })).toHaveAttribute('aria-pressed', 'true');
  if (SHOT) {
    await page.waitForTimeout(1500);
    for (let i = 0; i < 4; i++) {
      await page.locator('.cs').first().screenshot({ path: `${SHOT}/ip-car-${i}.png` });
      if (i < 3) await page.getByRole('button', { name: 'Diapositiva siguiente' }).click();
      await page.waitForTimeout(500);
    }
    await page.screenshot({ path: `${SHOT}/ip-page.png`, fullPage: true });
  }
  expect(errs).toEqual([]);
});
