import { expect, test } from '@playwright/test';
import { fake, watch } from './fake';

const DATA = {
  portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Hola', contact_email: 'prueba@example.com', socials: {}, sections: [{ type: 'packages', items: [{ name: '1 video', text: 'Un video.' }, { name: '3 videos', text: 'Tres videos.' }] }], is_published: true }],
  portfolio_items: []
};
for (const width of [390, 1280]) {
  test(`«Pedir cotización» lleva al formulario y llega como solicitud (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 844 });
    await fake(context, DATA);
    const sent: Record<string, unknown>[] = [];
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    await context.route('**/functions/v1/inquiry', (r) => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors, body: 'ok' });
      sent.push(r.request().postDataJSON());
      return r.fulfill({ status: 200, headers: cors, json: { ok: true } });
    });
    const errs = watch(page);
    await page.goto('/?lang=es');
    const quotes = page.locator('.pfx-pack a');
    await expect(quotes).toHaveCount(2);
    await expect(page.locator('.pfx-pack a[href^="mailto:"]')).toHaveCount(0);
    await quotes.nth(1).click();
    const form = page.locator('.pfx-form');
    await expect(form.locator('.pfx-form-pack')).toContainText('3 videos');
    await expect(form.locator('.pfx-form-pack')).toBeInViewport();
    await form.getByLabel('Tu nombre').fill('Prueba');
    await form.getByLabel('Correo').fill('marca@example.com');
    await form.getByLabel('Cuéntame la idea').fill('Quiero tres videos para mi marca.');
    if (process.env.SHOT) await page.waitForTimeout(1200).then(() => page.screenshot({ path: `${process.env.SHOT}/cotizar-${width}.png` }));
    await form.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.locator('.pfx-form-done')).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ action: 'submit', name: 'Prueba', email: 'marca@example.com', kind: 'Cotización: 3 videos' });
    // Pedir otro paquete vuelve a abrir el formulario, y se puede quitar.
    await quotes.first().click();
    await expect(form.locator('.pfx-form-pack')).toContainText('1 video');
    await form.getByRole('button', { name: 'Quitar paquete' }).click();
    await expect(form.locator('.pfx-form-pack')).toHaveCount(0);
    expect(errs).toEqual([]);
  });
}
