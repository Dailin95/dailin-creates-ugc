import { expect, test } from '@playwright/test';

test('planner gratis: marca días, gana estrella, guarda y vuelve', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-28T10:00:00-05:00'));
  const out: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1')) out.push(r.url()); });
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const menu = (t: string) => page.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: t }).click();
  for (const width of [320, 390, 820, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/planner/');
    if (width === 320) await page.getByRole('button', { name: 'Abrir', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Enero 2027');
    for (const t of ['Inicio', 'Mi día', 'Hábitos', 'Más']) {
      await menu(t);
      expect(await page.evaluate(() => [...document.querySelectorAll('#vista *, header *, #idea *, #menu *')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length)).toBe(0);
    }
  }
  await menu('Inicio');
  await page.getByLabel('Meta 1', { exact: true }).fill('Hacer mi portafolio');
  await page.getByRole('radio', { name: 'Grabar' }).click();
  await page.getByRole('button', { name: '9 de enero', exact: true }).click();
  await page.getByRole('radio', { name: 'Abrir un día' }).click();
  await page.getByRole('button', { name: '9 de enero, Grabar' }).click();
  await page.getByRole('checkbox', { name: 'Grabar' }).click();
  await expect(page.getByText('Día completo')).toBeVisible();
  await menu('Hábitos');
  await page.getByRole('checkbox', { name: /^Hábito 1, Lunes/ }).click();
  await expect(page.getByLabel('Hábito 1', { exact: true })).toHaveValue('Aplicar 10 minutos');
  await menu('Mi día');
  await page.getByLabel('Lo más importante').fill('Descansar temprano');
  await page.getByLabel('Captura una idea').fill('<img src=x onerror=alert(1)>');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await menu('Más');
  // Comidas y ejercicios viven adentro: sin enlaces, sin correo y sin volver a entrar.
  await expect(page.locator('a[href*="gym."]')).toHaveCount(0);
  expect(await page.content()).not.toMatch(/claude|tu correo/i);
  await page.getByRole('button', { name: /Mis comidas/ }).click();
  await page.getByRole('button', { name: 'Desayuno Escoger' }).click();
  await page.getByRole('button', { name: 'Poner Yogur con plátano' }).click();
  await page.getByRole('button', { name: /Yogur con plátano/ }).first().click();
  await expect(page.getByText('170 g')).toBeVisible();
  await page.getByRole('button', { name: 'Más personas' }).click();
  await expect(page.getByText('340 g')).toBeVisible();
  await menu('Más');
  await page.getByRole('button', { name: /Mis comidas/ }).click();
  await page.getByRole('radio', { name: 'Compras' }).click();
  await page.getByRole('checkbox', { name: 'plátano' }).click();
  await page.getByLabel('Agregar a la lista').fill('Café');
  await page.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'plátano' })).toHaveAttribute('aria-checked', 'true');
  await menu('Más');
  await page.getByRole('button', { name: /Mis ejercicios/ }).click();
  await page.getByRole('button', { name: /Pausa suave/ }).click();
  await page.getByRole('button', { name: 'Poner en mi día' }).click();
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.getByRole('button', { name: 'Empezar' }).click();
  await expect(page.getByRole('timer')).not.toHaveText('40', { timeout: 4000 });
  for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByText('Rutina completa')).toBeVisible();
  await menu('Mi día');
  await expect(page.getByRole('button', { name: 'Desayuno Yogur con plátano' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Listo: Tarea 1' })).toHaveAttribute('aria-checked', 'true');
  await menu('Más');
  await page.getByRole('button', { name: 'Dónde apliqué' }).click();
  await page.getByRole('button', { name: 'Anotar una marca' }).click();
  await page.getByLabel('Marca 1').fill('Una marca');
  await page.getByRole('button', { name: 'Cambiar el color' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'flor');
  await expect(page.getByLabel('Meta 1', { exact: true })).toHaveValue('Hacer mi portafolio');
  await expect(page.getByRole('button', { name: '9 de enero, Grabar, completo' })).toBeVisible();
  await expect(page.locator('#victorias')).toHaveText('1 de 1');
  await expect(page.getByRole('region', { name: 'Hoy' })).toContainText('Descansar temprano');
  await expect(page.getByRole('button', { name: /Mis comidas/ })).toContainText('Hoy: 1 de 4');
  // La copia guarda todo y se puede abrir en otro dispositivo.
  await menu('Más');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Guardar una copia' }).click()]);
  const path = await file.path();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByLabel('Meta 1', { exact: true })).toHaveValue('');
  page.on('dialog', (d) => void d.accept());
  await menu('Más');
  const [pick] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Abrir una copia' }).click()]);
  await pick.setFiles(path);
  await expect(page.getByLabel('Meta 1', { exact: true })).toHaveValue('Hacer mi portafolio');
  await menu('Más');
  await page.getByRole('button', { name: 'Mis ideas' }).click();
  await expect(page.getByLabel('Idea 1')).toHaveValue('<img src=x onerror=alert(1)>');
  // La portada se cierra y se vuelve a abrir con el nombre.
  await page.getByRole('button', { name: 'Portada', exact: true }).click();
  await page.getByLabel('Tu nombre').fill('Ana');
  await page.getByRole('button', { name: 'Abrir', exact: true }).click();
  await expect(page.getByText('El planner de Ana')).toBeVisible();
  expect(errors).toEqual([]);
  expect(out).toEqual([]);
});
