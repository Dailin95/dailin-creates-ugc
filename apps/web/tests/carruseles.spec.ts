import { expect, test } from '@playwright/test';
import { fake, watch } from './fake';

const BODY = 'GUION\nHoy te cuento algo de mi rutina, con calma y sin prisa.\nPrimero me lavo la cara.\nDespués me pongo el gel.\n\nPOST\nHoy mi acné salió con brillo.\nCaption: Texto del post\n\nCARRUSEL\nAntes de ponerte un parche en un granito\n\nCara lavada y bien seca. Sin crema debajo, o no se pega.\n\nUno por granito, y déjalo quieto. El tiempo lo dice la caja.\n\n¿Con brillo o transparente?\nCaption: Texto del carrusel';
const DATA = { scripts: [{ id: 's1', title: 'Parches', hook: '¿Skincare con acné?', body: BODY, cta: '¿Tú lo usarías?', language: 'es' }] };

for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`carrusel: se pasa, se cambia de versión y se recuerda (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    const errs = watch(page);
    await page.goto('/centro/reutilizar');
    await page.getByText('Hacer uno a mano').click();
    await page.getByLabel('Usar un guion que ya tengo').selectOption('s1');
    await page.getByRole('button', { name: 'Crear post y carrusel' }).click();
    const vers = page.getByRole('group', { name: 'Versiones de Carrusel' }).getByRole('button');
    // Sin elegir nada, abre en el estilo de siempre.
    await expect(vers.filter({ hasText: 'Tú y la cursiva' })).toHaveAttribute('aria-pressed', 'true');
    await vers.filter({ hasText: 'Marcador' }).click();
    await expect(vers.filter({ hasText: 'Marcador' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Diapositiva siguiente' }).click();
    await expect(page.getByRole('button', { name: 'Guardar solo la 2' })).toBeVisible();
    // La diapositiva está dibujada, no en blanco, y nada se sale de la pantalla.
    const out = await page.evaluate(() => [...document.querySelectorAll('.cs button,.cs-frame,.cs-side *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && !e.closest('.cs-vers,.cs-view') && (r.left < -1 || r.right > window.innerWidth + 1); }).map((e) => e.className || e.textContent));
    expect(out).toEqual([]);
    await page.reload();
    await expect(vers.filter({ hasText: 'Marcador' })).toHaveAttribute('aria-pressed', 'true');
    expect(errs).toEqual([]);
  });
}
