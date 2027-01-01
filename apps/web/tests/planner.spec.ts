import { expect, test, type Page } from '@playwright/test';

/** Como quien ya entró, pero sin servidor: lo suyo queda en el dispositivo. */
const solo = (page: Page) => page.addInitScript(() => localStorage.setItem('planner-creadora-acceso', '{"solo":true}'));

test('planner gratis: marca días, gana estrella, guarda y vuelve', async ({ page }) => {
  await solo(page);
  // Recorre el planner entero en tres tamaños: unos 30 s aquí y más en el servidor de pruebas.
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date('2026-12-28T10:00:00-05:00'));
  const out: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1')) out.push(r.url()); });
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const menu = (t: string) => page.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: t }).click();
  for (const width of [320, 390, 820]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/planner/');
    if (width === 320) await page.getByRole('button', { name: 'Abrir mi planner', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Enero 2027' })).toBeVisible();
    for (const t of ['Inicio', 'Mi día', 'Hábitos', 'Más']) {
      await menu(t);
      expect(await page.evaluate(() => [...document.querySelectorAll('#vista *, header *, #idea *, #menu *')].filter((x) => { if (x.closest('.preg,.bandeja')) return false; const r = x.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length)).toBe(0);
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
  expect(await page.locator('#dentro').innerHTML()).not.toMatch(/claude/i);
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
  await page.getByRole('button', { name: 'Abrir mi planner', exact: true }).click();
  await expect(page.getByText('El planner de Ana')).toBeVisible();
  expect(errors).toEqual([]);
  expect(out).toEqual([]);
});

test('planner gratis: el panel dice qué toca, se tacha y lo atrasado pasa a hoy', async ({ page }) => {
  await solo(page);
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
  await solo(page);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/tarjetas/planner/');
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/planner\/$/);
  await expect(page.getByRole('button', { name: 'Abrir mi planner', exact: true })).toBeVisible();
  expect(await page.evaluate(() => [...document.images].filter((i) => !i.hidden && i.complete && !i.naturalWidth).length)).toBe(0);
  expect(errors).toEqual([]);
});

test('planner gratis: comidas y rutinas van al día que ella quiera, se mueven y la semana se llena sola', async ({ page }) => {
  await solo(page);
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

test('planner acostado: el cuaderno se abre en dos páginas y al girar sigue con lo mismo', async ({ page }) => {
  test.setTimeout(90_000);
  await solo(page);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.clock.setFixedTime(new Date('2027-01-15T10:00:00-05:00'));
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto('/planner/');
  await page.getByRole('button', { name: 'Abrir mi planner', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mi planner 2027' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mis espacios' })).toBeVisible();
  const barra = (t: string) => page.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: t }).click();
  const guardado = () => page.evaluate(() => JSON.parse(localStorage.getItem('planner-creadora-v1')!));
  // Hoy y prioridades se escriben y se marcan ahí mismo.
  await page.getByLabel('Agregar a hoy').fill('Revisar contenido'); await page.keyboard.press('Enter');
  await page.getByRole('checkbox', { name: 'Revisar contenido' }).click();
  await page.getByLabel('Meta 1', { exact: true }).fill('Mi rutina');
  let d = await guardado(); expect(d.d['2027-01-15'].x).toEqual([{ t: 'Revisar contenido', k: true, z: '' }]); expect(d.g['2027-01'][0].t).toBe('Mi rutina');
  // Un día se abre a la derecha y el mes se marca a la izquierda.
  await page.getByRole('button', { name: '18 de enero', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Lunes 18 de enero' })).toBeVisible();
  await page.getByRole('radio', { name: 'Publicar' }).click();
  await page.getByRole('button', { name: '20 de enero', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Miércoles 20 de enero' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Publicar' }).click();
  await expect(page.locator('#victorias')).toHaveText('2 de 2');
  await page.getByRole('button', { name: 'Que se llene solo' }).click();
  await page.getByRole('button', { name: 'Llenar enero' }).click();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  expect(Object.values((await guardado()).d as Record<string, { s: string[] }>).flatMap((x) => x.s)).toEqual(['publicar']);
  // Cada parte cabe, en iPad chico y en grande: nada se sale de su página.
  for (const [width, height] of [[1024, 690], [1180, 820], [1366, 1024]]) {
    await page.setViewportSize({ width, height });
    for (const t of ['Inicio', 'Calendario', 'Workout', 'Meal Planner', 'Command Center', 'Mis notas']) {
      await barra(t);
      await expect(page.locator('.pag')).toHaveCount(2);
      expect(await page.evaluate(() => [...document.querySelectorAll('.pag *, #barra *')].filter((x) => { if (x.closest('.preg,.bandeja')) return false; const r = x.getBoundingClientRect(), c = (x.closest('.pag') || document.body).getBoundingClientRect(); return r.width && (r.right > c.right + 1 || r.left < c.left - 1); }).map((x) => x.className || x.tagName)), `${t} ${width}`).toEqual([]);
    }
  }
  // La idea que se escribe acostado está al ponerlo de pie, y al revés.
  await page.getByLabel('Captura una idea').fill('Idea acostada'); await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByLabel('Idea 1')).toHaveValue('Idea acostada');
  await barra('Command Center');
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(page.getByRole('heading', { name: 'Enero 2027' })).toBeVisible();
  await expect(page.getByLabel('Captura una idea')).toBeVisible();
  // Si está escribiendo, la hoja no cambia hasta que termina.
  await page.getByLabel('Meta 1', { exact: true }).focus();
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.keyboard.type('!');
  expect((await guardado()).g['2027-01'][0].t).toContain('!');
  await page.getByLabel('Meta 1', { exact: true }).blur();
  await expect(page.getByRole('heading', { name: 'Mis espacios' })).toBeVisible();
  expect(errors).toEqual([]);
});

type Fila = { data: unknown; rev: number; name: string; news: boolean };
/** El servidor de mentira cumple lo mismo que la migración 0045: cada token abre solo lo de su persona. */
function servidor() {
  const gente = new Map<string, Fila>(), acceso = new Map<string, string>(), pidio = new Map<string, { name: string; news: boolean }>();
  const est = { falla: '' };
  const contesta = (b: Record<string, unknown>): [number, unknown] => {
    if (est.falla && b.action === 'ask') return [502, { error: est.falla }];
    const e = String(b.email ?? '');
    if (b.action === 'ask') { pidio.set(e, { name: String(b.name), news: b.news === true }); return [200, { ok: true }]; }
    if (b.action === 'enter') {
      const p = pidio.get(e); if (!p || b.code !== '123456') return [401, { error: 'code' }];
      const f = gente.get(e) ?? { data: null, rev: 0, ...p }; gente.set(e, f); const t = `${acceso.size}`.padStart(64, 'a'); acceso.set(t, e); return [200, { ...f, token: t }];
    }
    const quien = acceso.get(String(b.token)), f = quien ? gente.get(quien) : undefined;
    if (!f || !quien) return [401, { error: 'access' }];
    if (b.action === 'load') return [200, { ...f, email: quien }];
    if (b.action === 'save') { if (b.rev !== f.rev) return [200, { ok: false, data: f.data, rev: f.rev }]; f.data = b.data; f.rev++; return [200, { ok: true, rev: f.rev }]; }
    if (b.action === 'news') { f.news = b.on === true; return [200, { news: f.news }]; }
    if (b.action === 'out') acceso.delete(String(b.token));
    if (b.action === 'erase') { gente.delete(quien); acceso.delete(String(b.token)); }
    return [200, { ok: true }];
  };
  const pon = (page: Page) => page.context().route('https://bapjfqrgwfullujfebis.supabase.co/**', (r) => { const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h }); const [s, j] = contesta(r.request().postDataJSON() as Record<string, unknown>); return r.fulfill({ status: s, headers: h, json: j }); });
  return { gente, est, pon };
}
const entra = async (page: Page, nombre: string, correo: string) => {
  await page.goto('/planner/');
  await page.getByLabel('Tu nombre').fill(nombre); await page.getByLabel('Tu correo', { exact: true }).fill(correo);
  await page.getByRole('button', { name: 'Abrir mi planner', exact: true }).click();
  await page.getByLabel('Código de 6 números').fill('123456');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
};

test('planner: cada persona entra con su correo y solo ve lo suyo, en cualquier dispositivo', async ({ browser }) => {
  const s = servidor(), abre = async (w = 390) => { const p = await (await browser.newContext({ viewport: { width: w, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' })).newPage(); await s.pon(p); return p; };
  const ana = await abre();
  await ana.goto('/planner/');
  await ana.getByRole('button', { name: 'Abrir mi planner', exact: true }).click();
  await expect(ana.getByText('Escribe tu correo para darte tu acceso.')).toBeVisible();
  await expect(ana.locator('#dentro')).toBeHidden();
  await ana.getByLabel('Tu correo', { exact: true }).fill('Ana@x.co');
  await ana.getByLabel('Quiero recibir ideas y novedades').check();
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.getByRole('button', { name: 'Abrir mi planner', exact: true }).click();
  await expect(ana.getByText('Te mandé un código a ana@x.co')).toBeVisible();
  await ana.getByLabel('Código de 6 números').fill('000000');
  await expect(ana.getByText('Ese código no es')).toBeVisible();
  await expect(ana.locator('#dentro')).toBeHidden();
  await ana.getByLabel('Código de 6 números').fill('123 456');
  await ana.getByLabel('Captura una idea').fill('Idea secreta de Ana');
  await ana.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => JSON.stringify(s.gente.get('ana@x.co')?.data ?? '')).toContain('Idea secreta de Ana');
  expect(s.gente.get('ana@x.co')!.news).toBe(true);

  const bea = await abre(820);
  await entra(bea, 'Bea', 'bea@x.co');
  await bea.getByLabel('Captura una idea').fill('Idea de Bea');
  await bea.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => JSON.stringify(s.gente.get('bea@x.co')?.data ?? '')).toContain('Idea de Bea');
  expect(await bea.evaluate(() => JSON.stringify({ ...localStorage }) + document.body.innerHTML)).not.toContain('Ana');
  expect(s.gente.get('bea@x.co')!.news).toBe(false);

  // Ana entra en su computadora y ahí está lo suyo; lo que cambia allá llega a su teléfono.
  const compu = await abre(900);
  await entra(compu, '', 'ana@x.co');
  await expect(compu.getByText('El planner de Ana')).toBeVisible();
  await compu.getByLabel('Captura una idea').fill('Desde la compu');
  await compu.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => JSON.stringify(s.gente.get('ana@x.co')!.data)).toContain('Desde la compu');
  // El teléfono tenía algo sin guardar: se juntan, no se pierde nada.
  await ana.getByLabel('Captura una idea').fill('Desde el teléfono');
  await ana.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => JSON.stringify(s.gente.get('ana@x.co')!.data)).toMatch(/Desde el teléfono.*Desde la compu|Desde la compu.*Desde el teléfono/);
  await compu.reload();
  await expect.poll(() => compu.evaluate(() => localStorage.getItem('planner-creadora-v1'))).toContain('Desde el teléfono');

  // Salir no deja nada en ese dispositivo, y otra persona empieza limpia.
  await compu.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: 'Más' }).click();
  await expect(compu.getByText('Entraste con ana@x.co')).toBeVisible();
  await compu.getByRole('button', { name: 'Salir', exact: true }).click();
  await expect(compu.getByLabel('Tu correo', { exact: true })).toBeVisible();
  expect(await compu.evaluate(() => JSON.stringify({ ...localStorage }))).not.toMatch(/Ana|ana@x|secreta/);
  await entra(compu, 'Cata', 'cata@x.co');
  await expect.poll(() => s.gente.get('cata@x.co')?.rev ?? 0).toBeGreaterThan(0);
  expect(JSON.stringify(s.gente.get('cata@x.co'))).not.toMatch(/Ana|secreta/);

  // Borrar mi acceso borra correo y contenido.
  ana.on('dialog', (d) => void d.accept());
  await ana.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: 'Más' }).click();
  await ana.getByRole('button', { name: 'Borrar mi acceso' }).click();
  await expect(ana.getByText('Borré tu correo y tu planner.')).toBeVisible();
  expect(s.gente.has('ana@x.co')).toBe(false);
});

test('planner: lo que ya tenías escrito entra a tu acceso, y si el correo falla puedes empezar igual', async ({ page }) => {
  const s = servidor(); await s.pon(page);
  await page.addInitScript(() => { if (!sessionStorage.x) { sessionStorage.x = '1'; localStorage.setItem('planner-creadora-v1', JSON.stringify({ y: 'Eva', i: [{ t: 'La de antes', f: 'Hablando' }] })); } });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [w, h] of [[320, 568], [390, 664], [820, 1180], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/planner/');
    expect(await page.evaluate(() => [...document.querySelectorAll('#tapa .bajo *')].filter((x) => { if (x.closest('#temas')) return false; const r = x.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length)).toBe(0);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/acceso-${w}.png`, fullPage: true });
  }
  s.est.falla = 'mail';
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel('Tu correo', { exact: true }).fill('eva@x.co');
  await page.getByRole('button', { name: 'Abrir mi planner', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar solo en este dispositivo' }).click();
  await expect(page.getByText('El planner de Eva')).toBeVisible();
  await page.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: 'Más' }).click();
  await page.getByRole('button', { name: 'Conectarlo a mi correo' }).click();
  s.est.falla = '';
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Abrir mi planner', exact: true }).click();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/acceso-codigo.png`, fullPage: true });
  await page.getByLabel('Código de 6 números').fill('123456');
  await expect.poll(() => JSON.stringify(s.gente.get('eva@x.co')?.data ?? '')).toContain('La de antes');
  await page.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: 'Más' }).click();
  await page.getByRole('checkbox', { name: 'Quiero recibir ideas y novedades' }).click();
  await expect.poll(() => s.gente.get('eva@x.co')!.news).toBe(true);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/acceso-mas.png`, fullPage: true });
});

test('planner gratis: los stickers se pegan, se quitan y quedan guardados', async ({ page }) => {
  await solo(page);
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.clock.setFixedTime(new Date('2027-01-15T10:00:00-05:00'));
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/planner/');
  await page.evaluate(() => {
    localStorage.setItem('planner-creadora-v1', JSON.stringify({ p: { '2027-01-05': ['lazo', '../../x', 'toString', 7], nada: ['lazo'] } }));
    sessionStorage.setItem('planner-creadora-v1', '1');
  });
  await page.reload();
  const guardado = () => page.evaluate(() => JSON.parse(localStorage.getItem('planner-creadora-v1')!).p);
  await page.getByRole('radio', { name: 'Stickers' }).click();
  await page.getByRole('button', { name: 'Sticker flor', exact: true }).click();
  await page.getByRole('button', { name: '20 de enero', exact: true }).click();
  // Lo que no es un sticker del planner no entra, aunque venga en una copia.
  expect(await guardado()).toEqual({ '2027-01-05': ['lazo'], '2027-01-20': ['flor'] });
  await page.reload();
  await page.getByRole('radio', { name: 'Stickers' }).click();
  await page.getByRole('button', { name: 'Sticker lazo', exact: true }).click();
  await page.getByRole('button', { name: '5 de enero, sticker lazo' }).click();
  expect(await guardado()).toEqual({ '2027-01-20': ['flor'] });
  // En Mi día se pegan directo y se ven en la hoja, hasta ocho. Tocarlos ahí los despega.
  await page.getByRole('navigation', { name: 'Partes del planner' }).getByRole('button', { name: 'Mi día' }).click();
  const hoja = page.getByRole('group', { name: 'Stickers pegados' });
  await expect(hoja.getByText('Aquí se pegan los que toques.')).toBeVisible();
  const mios = ['lazo', 'flor', 'sol', 'luna', 'rama', 'loto', 'ramo', 'corazón', 'planta'];
  for (const n of mios) await page.getByRole('button', { name: `Sticker ${n}`, exact: true }).click();
  await expect(hoja.getByRole('button')).toHaveCount(8);
  await expect(page.getByText('Caben 8 por día')).toBeVisible();
  const caja = (await hoja.boundingBox())!;
  for (const b of await hoja.locator('img').all()) { const r = (await b.boundingBox())!; expect(r.x).toBeGreaterThan(0); expect(r.x + r.width).toBeLessThan(390); expect(r.height).toBeGreaterThan(70); expect(r.y + r.height).toBeLessThan(caja.y + caja.height + 14); }
  await expect(page.locator('.deldia .uno')).toHaveAttribute('src', 's/corazon.webp');
  await hoja.getByRole('button', { name: 'Despegar sol' }).click();
  await expect(hoja.getByRole('button')).toHaveCount(7);
  await expect(page.getByRole('button', { name: 'Sticker sol', exact: true })).toHaveAttribute('aria-pressed', 'false');
  expect((await guardado())['2027-01-15']).toEqual(['lazo', 'flor', 'luna', 'rama', 'loto', 'ramo', 'corazon']);
  expect(await page.evaluate(() => [...document.images].filter((i) => !i.hidden && i.complete && !i.naturalWidth).length)).toBe(0);
  expect(errors).toEqual([]);
});

test('planner gratis: broche y marcapáginas se escogen en la entrada y quedan guardados', async ({ page }) => {
  await solo(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/planner/');
  const src = (id: string) => page.locator(id).getAttribute('src');
  // Sin escoger, van con la portada.
  expect(await src('#broche')).toBe('h/b-flores.webp');
  await page.getByRole('radio', { name: 'Portada azul', exact: true }).click();
  expect(await src('#broche')).toBe('h/b-azul.webp');
  await page.getByRole('button', { name: 'Broche', exact: true }).click();
  await expect(page.getByRole('radio')).toHaveCount(5);
  await page.getByRole('radio', { name: 'Broche cuero', exact: true }).click();
  await page.getByRole('button', { name: 'Marcapáginas', exact: true }).click();
  await page.getByRole('radio', { name: 'Marcapáginas vino' }).click();
  await page.reload();
  expect(await src('#broche')).toBe('h/b-cuero.webp');
  expect(await src('#marcap')).toBe('h/m-vino.webp');
  expect(await page.evaluate(() => [...document.images].filter((i) => !i.hidden && i.complete && !i.naturalWidth).length)).toBe(0);
});

test('planner gratis: las 20 portadas se escogen, traen sus colores y quedan guardadas', async ({ page }) => {
  await solo(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/planner/');
  // Quien entra por primera vez empieza con Coquette; las 6 de cristal siguen al final.
  await expect(page.locator('#portada')).toHaveAttribute('src', 'k/coquette.webp');
  await expect(page.locator('#temas .foto')).toHaveCount(20);
  await expect(page.getByRole('radio')).toHaveCount(26);
  for (const b of await page.locator('#temas .foto').all()) { await b.click(); expect(await page.locator('#portada').evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBe(600); }
  await page.getByRole('radio', { name: 'Portada matcha' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'verde');
  await expect(page.locator('#broche')).toHaveAttribute('src', 'h/b-salvia.webp');
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Portada matcha' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Portada matcha' })).toBeInViewport();
  await page.getByRole('radio', { name: 'Portada vino', exact: true }).click();
  await expect(page.locator('#portada')).toBeHidden();
  await expect(page.locator('#tapaanio')).toBeVisible();
});

test('planner: al juntar dos dispositivos, la portada va con sus colores', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('planner-creadora-v1', JSON.stringify({ d: {}, g: {}, z: 'verde', u: 'matcha', i: [{ t: 'Idea de aquí' }] })); });
  await page.route('**/functions/v1/planner', async (r) => { const a = r.request().postDataJSON().action; await r.fulfill({ json: a === 'enter' ? { ok: true, token: 'x'.repeat(43), name: 'Ana', rev: 3, data: { d: {}, g: {}, z: 'azul', u: 'luna', q: 'cuero', i: [{ t: 'Idea de allá' }] } } : { ok: true, rev: 4 } }); });
  await page.goto('/planner/');
  await page.getByRole('textbox', { name: 'Tu correo' }).fill('ana@example.com');
  await page.getByRole('button', { name: 'Abrir mi planner', exact: true }).click();
  await page.getByLabel('Código de 6 números').fill('123456');
  await expect.poll(() => page.evaluate(() => { const o = JSON.parse(localStorage.getItem('planner-creadora-v1')!); return [o.u, o.z, o.q, o.i.length].join(); })).toBe('matcha,verde,cuero,2');
});
