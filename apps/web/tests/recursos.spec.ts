import { expect, test } from '@playwright/test';
import { fake, watch, type Tables } from './fake';

const row = (id: string, title: string, tags: string[], more = {}) => ({ id, title, tags, kind: 'note', url: null, body: 'Línea uno\nLínea dos', created_at: '2027-01-01T00:00:00Z', ...more });
const DATA: Tables = { resources: [
  row('a', 'Mi página de prueba', ['vigente'], { kind: 'link', url: 'https://example.com/prueba' }),
  row('b', 'Lista antes de publicar', ['vigente'], { kind: 'template' }),
  row('c', 'Un gancho que me gustó', ['inspiracion', 'formula']),
  row('d', 'Versión anterior · Un guion', ['version-anterior']),
  row('e', 'Respaldo · Notas', ['respaldo']),
  row('f', 'Versión anterior · Hooks de enero', ['hooks']),
  row('g', 'Un post con cambio pedido', ['cambio-post'])
] };

for (const width of [320, 390, 820, 1280]) {
  test(`Recursos separa lo vigente de lo viejo (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 844 });
    await fake(context, DATA);
    const errs = watch(page);
    await page.goto('/centro/recursos');
    const rows = page.locator('.brand-row');
    await expect(rows).toHaveCount(2);
    await expect(page.getByRole('link', { name: 'Abrir' })).toHaveAttribute('href', 'https://example.com/prueba');
    await page.getByText('Leer').nth(1).click();
    await expect(page.getByText('Línea dos').nth(1)).toBeVisible();
    for (const b of await page.locator('.brand-row .btn, .chip-btn').all()) {
      const x = (await b.boundingBox())!;
      expect(x.x + x.width).toBeLessThanOrEqual(width);
    }
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/recursos-${width}.png` });
    await page.getByRole('tab', { name: /Inspiración/ }).click();
    await expect(rows).toHaveCount(1);
    await page.getByRole('tab', { name: /Versiones anteriores/ }).click();
    await expect(rows).toHaveCount(3);
    // Buscar encuentra en cualquier grupo.
    await page.getByLabel('Buscar', { exact: true }).fill('página de prueba');
    await expect(rows).toHaveCount(1);
    await page.getByLabel('Buscar', { exact: true }).fill('cambio pedido');
    await expect(rows).toHaveCount(0);
    expect(errs).toEqual([]);
  });
}
