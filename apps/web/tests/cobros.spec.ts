import { expect, test } from '@playwright/test';
import { fake, watch } from './fake';
// Cobros en tablero: números de sus facturas, pestañas, lista y detalle. Clientes inventados para la prueba.
// La fecha se saca con la hora de la pantalla (Miami), no con la del servidor: de noche allá ya es mañana.
const on = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const inv = (i: number, company: string, items: [string, number][], status: string, issued: number, due: number, paid?: number) => ({
  id: `0000000${i}-0000-4000-8000-000000000000`, kind: 'invoice', number: `INV-00${i}`, status, lang: 'es', currency: 'USD', total: items.reduce((a, x) => a + x[1], 0),
  data: { client: { name: 'Persona de ejemplo', company, email: `hola${i}@ejemplo.com`, address: '' }, items: items.map(([desc, price]) => ({ desc, qty: 1, price })) },
  issued_on: on(issued), due_on: on(due), paid_on: paid === undefined ? null : on(paid), emailed_at: status === 'sent' ? new Date().toISOString() : null, thanks_at: null,
  stripe_link_url: status === 'sent' ? 'https://ejemplo.com/pagar' : null, created_at: new Date(Date.now() - i * 1000).toISOString()
});
const documents = [
  inv(1, 'Café Ejemplo', [['2 videos UGC', 200], ['Anuncios 3 meses', 60], ['Material en bruto', 40]], 'sent', -5, 5),
  inv(2, 'Marca de prueba', [['1 video UGC', 100]], 'sent', -30, -3),
  inv(3, 'Tienda Inventada', [['3 videos UGC', 300]], 'paid', -40, -30, -36),
  inv(4, 'App de muestra', [['Demo en pantalla', 150]], 'paid', -12, -2, -10),
  inv(5, 'Anulada', [['Nada', 999]], 'void', -12, -2)
];
for (const [n, w, h] of [['chico', 320, 700], ['iphone', 390, 844], ['ipad', 820, 1180], ['pc', 1366, 1024]] as const)
  test(`cobros en tablero (${n})`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: h });
    await fake(context, { documents });
    await page.route('**/functions/v1/pay', (r) => r.fulfill({ json: { connected: true, charges: true, live: true, hook: true, name: 'Cuenta de prueba', paid: 0 }, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }));
    const errs = watch(page);
    await page.goto('/centro/cobros');
    const cb = page.locator('.cb');
    await expect(cb.locator('.cb-nums')).toContainText('$400.00');
    await expect(cb.locator('.cb-got')).toContainText('$450.00');
    await expect(cb.locator('.cb-nums')).toContainText('3 días');
    await expect(cb.locator('.cb-row')).toHaveCount(4);
    if (w < 744) { await expect(cb.locator('.cb-det')).toHaveCount(0); await cb.locator('.cb-row').first().click(); }
    await expect(cb.locator('.cb-det')).toContainText('INV-001');
    await expect(cb.locator('.cb-items li')).toHaveCount(3);
    await cb.getByRole('button', { name: 'Link de pago' }).click();
    await expect(cb.locator('.pay-link')).toContainText('ejemplo.com/pagar');
    await cb.getByRole('button', { name: 'Link de pago' }).click();
    const cut = await page.evaluate(() => [...document.querySelectorAll('.cb button, .cb a')].filter((e) => !e.closest('.cb-tabs') && e.getBoundingClientRect().right > innerWidth - 4).map((e) => e.textContent));
    expect(cut).toEqual([]);
    if (process.env.FOTOS) { await page.addStyleTag({ content: '.bell-tip{display:none}' }); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.FOTOS}/cobros-${n}.png`, fullPage: w < 744 }); }
    await cb.getByRole('button', { name: /^Vencidas/ }).click();
    await expect(cb.locator('.cb-row')).toHaveCount(1);
    await expect(cb.locator('.cb-row')).toContainText('Venció hace 3 días');
    await cb.getByRole('button', { name: '+ Nuevo cobro' }).click();
    await expect(page.getByRole('button', { name: 'Enviar factura por correo' })).toBeEnabled();
    await page.getByRole('button', { name: '‹ Tus facturas' }).click();
    await expect(cb).toBeVisible();
    expect(errs).toEqual([]);
  });

test('cobros sin facturas invita a hacer la primera', async ({ page, context }) => {
  await fake(context, {});
  await page.goto('/centro/cobros');
  await expect(page.getByText('Aquí verás a quién le cobraste y quién ya pagó.')).toBeVisible();
  await expect(page.locator('.cb-nums')).toContainText('Sin pagos');
});
