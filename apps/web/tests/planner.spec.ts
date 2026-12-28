import { expect, test } from '@playwright/test';

test('planner gratis: marca días, gana estrella, guarda y vuelve', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-28T10:00:00-05:00'));
  const out: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1')) out.push(r.url()); });
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  for (const width of [320, 390, 820, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/planner/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Mi planner\s*de enero/);
    for (const t of ['Mes', 'Día', 'Ideas', 'Marcas']) {
      await page.getByRole('tab', { name: t }).click();
      expect(await page.evaluate(() => [...document.querySelectorAll('button,input,textarea,select,a')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length)).toBe(0);
    }
  }
  await page.getByRole('tab', { name: 'Mes' }).click();
  await page.getByLabel('Meta 1', { exact: true }).fill('Hacer mi portafolio');
  await page.getByRole('radio', { name: 'Grabar' }).click();
  await page.getByRole('button', { name: '9 de enero', exact: true }).click();
  await page.getByRole('radio', { name: 'Abrir un día' }).click();
  await page.getByRole('button', { name: '9 de enero, Grabar' }).click();
  await page.getByRole('checkbox', { name: 'Grabar' }).click();
  await expect(page.getByText('Este día se ganó su estrella')).toBeVisible();
  await page.getByRole('tab', { name: 'Ideas' }).click();
  await page.getByRole('button', { name: 'Dame un inicio' }).click();
  await page.getByLabel('Idea 1').fill('<img src=x onerror=alert(1)>');
  await page.getByRole('tab', { name: 'Marcas' }).click();
  await page.getByRole('button', { name: 'Anotar una marca' }).click();
  await page.getByLabel('Marca 1').fill('Una marca');
  await page.reload();
  await expect(page.getByLabel('Meta 1', { exact: true })).toHaveValue('Hacer mi portafolio');
  await expect(page.getByRole('button', { name: '9 de enero, Grabar, con estrella' })).toBeVisible();
  await expect(page.locator('#cuenta')).toHaveText('1 estrella');
  // La copia guarda todo y se puede abrir en otro dispositivo.
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Guardar una copia' }).click()]);
  const path = await file.path();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByLabel('Meta 1', { exact: true })).toHaveValue('');
  page.on('dialog', (d) => void d.accept());
  const [pick] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Abrir una copia' }).click()]);
  await pick.setFiles(path);
  await expect(page.getByLabel('Meta 1', { exact: true })).toHaveValue('Hacer mi portafolio');
  await page.getByRole('tab', { name: 'Ideas' }).click();
  await expect(page.getByLabel('Idea 1')).toHaveValue('<img src=x onerror=alert(1)>');
  expect(errors).toEqual([]);
  expect(out).toEqual([]);
});
