import { expect, test } from '@playwright/test';

test('planner gratis: marca días, gana estrella, guarda y vuelve', async ({ page }) => {
  // Recorre el planner entero en cuatro tamaños: unos 30 s aquí y más en el servidor de pruebas.
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date('2026-12-28T10:00:00-05:00'));
  const out: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1')) out.push(r.url()); });
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const menu = (t: string) => page.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: t }).click();
  for (const width of [320, 390, 820, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/planner/');
    if (width === 320) await page.getByRole('button', { name: 'Abrir', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Enero 2027' })).toBeVisible();
    for (const t of ['Inicio', 'Mi día', 'Hábitos', 'Más']) {
      await menu(t);
      expect(await page.evaluate(() => [...document.querySelectorAll('#vista *, header *, #idea *, #menu *')].filter((x) => { if (x.closest('.preg')) return false; const r = x.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length)).toBe(0);
    }
  }
  await menu('Inicio');
  // Se llena solo con dos respuestas, y se puede deshacer.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vamos a llenarlo');
  await page.getByRole('radio', { name: '3', exact: true }).click();
  await page.getByRole('button', { name: 'Llenar enero' }).click();
  await expect(page.getByRole('button', { name: '2 de enero, Grabar', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '1 de enero', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '4 de enero, Publicar', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByRole('button', { name: '2 de enero', exact: true })).toBeVisible();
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
  await page.getByRole('button', { name: 'Poner en un día' }).click();
  await page.getByRole('button', { name: 'Poner hoy' }).click();
  await page.locator('.plato', { hasText: 'Pausa suave' }).click();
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
  // El panel: marcar algo lo quita, y las preguntas contestan con lo guardado.
  await menu('Inicio');
  await expect(page.getByRole('button', { name: '¿Qué como hoy?' })).toBeVisible();
  await page.getByRole('button', { name: '¿Qué como hoy?' }).click();
  await expect(page.locator('.resp')).toContainText('Yogur con plátano');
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

test('planner gratis: el panel dice qué toca, se tacha y lo atrasado pasa a hoy', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-28T10:00:00-05:00'));
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/planner/');
  await page.evaluate(() => {
    localStorage.setItem('planner-creadora-v1', JSON.stringify({ d: { '2026-12-26': { s: ['grabar'], k: [], x: [], n: '', f: '' }, '2026-12-28': { s: ['editar'], k: [], x: [], n: '', f: '' } }, m: [{ b: 'Una marca', f: '2026-12-15', s: 'Apliqué' }] }));
    sessionStorage.setItem('planner-creadora-v1', '1');
  });
  await page.reload();
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).toHaveText('Te esperan 3 cosas');
  await page.getByRole('button', { name: 'Listo: Editar' }).click();
  await expect(h1).toHaveText('Te esperan 2 cosas');
  await page.getByRole('button', { name: 'Pasar a hoy' }).first().click();
  await expect(page.getByText('Lo marcaste para hoy').first()).toBeVisible();
  await page.getByRole('checkbox', { name: 'Listo: Escríbele a Una marca' }).click();
  await expect(h1).toHaveText('Te espera una cosa');
  await page.getByRole('button', { name: '¿A quién le escribo?' }).click();
  await expect(page.locator('.resp')).toContainText('A nadie todavía');
  await page.getByRole('button', { name: '¿Qué como hoy?' }).click();
  await page.locator('.resp').getByRole('button', { name: 'Llenar mi semana' }).click();
  await expect(page.locator('.resp')).toContainText('Desayuno:');
  await page.reload();
  await expect(h1).toHaveText('Te espera una cosa');
});

test('planner gratis: la segunda entrada abre lo mismo y deja la dirección en /planner/', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/tarjetas/planner/');
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/planner\/$/);
  await expect(page.getByRole('button', { name: 'Abrir', exact: true })).toBeVisible();
  expect(await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).length)).toBe(0);
  expect(errors).toEqual([]);
});

test('planner gratis: comidas y rutinas van al día que ella quiera, se mueven y la semana se llena sola', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-28T10:00:00-05:00'));
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/planner/');
  await page.evaluate(() => {
    localStorage.setItem('planner-creadora-v1', JSON.stringify({ d: { '2026-12-28': { s: ['editar'], k: [], x: [], n: '', f: '' }, '2027-01-02': { s: ['grabar'], k: [], x: [], n: '', f: '' } } }));
    sessionStorage.setItem('planner-creadora-v1', '1');
  });
  await page.reload();
  const mas = async (n: RegExp) => { await page.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: 'Más' }).click(); await page.getByRole('button', { name: n }).click(); };
  const guardado = () => page.evaluate(() => JSON.parse(localStorage.getItem('planner-creadora-v1')!));
  // Una rutina en dos días, uno de ellos dentro de tres semanas.
  await mas(/Mis ejercicios/);
  await page.getByRole('button', { name: /Pausa suave/ }).click();
  await page.getByRole('button', { name: 'Poner en un día' }).click();
  await expect(page.getByText('Te sugiero el martes 29: está libre.')).toBeVisible();
  await page.getByRole('button', { name: 'Días después' }).click();
  await page.getByRole('button', { name: 'Lunes 18 de enero' }).click();
  await page.getByRole('button', { name: 'Poner 2 días' }).click();
  let d = await guardado();
  expect(d.d['2026-12-29'].x[0].t).toBe('Ejercicio: Pausa suave'); expect(d.d['2027-01-18'].x[0].t).toBe('Ejercicio: Pausa suave');
  // Se mueve a otro día y no queda en el de antes.
  await page.locator('.plato', { hasText: 'Pausa suave' }).click();
  await page.getByRole('button', { name: 'Cambiar de día' }).click();
  await page.getByRole('button', { name: 'Martes 29 de diciembre' }).click();
  await page.getByRole('button', { name: /^Jueves 31 de diciembre/ }).click();
  await page.getByRole('button', { name: 'Mover a el jueves 31'.replace('a el', 'al') }).click();
  d = await guardado(); expect(d.d['2026-12-29'].x).toEqual([]); expect(d.d['2026-12-31'].x).toHaveLength(1);
  // La semana se llena hasta los días pedidos, sin tocar el día de grabar, y se deshace.
  await page.getByRole('button', { name: 'Llenar mi semana' }).click();
  d = await guardado();
  const con = Object.keys(d.d).filter((k) => k <= '2027-01-03' && d.d[k].x.length);
  expect(con).toHaveLength(3); expect(con).not.toContain('2027-01-02');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  d = await guardado(); expect(Object.keys(d.d).filter((k) => k <= '2027-01-03' && d.d[k].x.length)).toEqual(['2026-12-31']);
  // Una receta en el día que escoge, avisando de lo que cambia.
  await mas(/Mis comidas/);
  await page.getByRole('button', { name: 'Llenar mi semana' }).click();
  d = await guardado(); expect(Object.keys(d.c)).toHaveLength(7);
  expect(d.c['2026-12-28'].d).not.toBe(d.c['2026-12-29'].d);
  await page.getByRole('radio', { name: 'Recetas' }).click();
  await page.getByRole('button', { name: /^Yogur con plátano/ }).click();
  await page.getByRole('button', { name: 'Poner en un día' }).click();
  await page.getByRole('button', { name: 'Miércoles 6 de enero' }).click();
  await page.getByRole('button', { name: /^Poner/ }).last().click();
  expect((await guardado()).c['2027-01-06'].d).toBe('yogurt');
  // Los días con algo puesto se ven en el calendario.
  await page.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: 'Inicio' }).click();
  await expect(page.getByRole('button', { name: '18 de enero, ejercicio', exact: true })).toBeVisible();
});
