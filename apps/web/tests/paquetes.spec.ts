import { expect, test } from '@playwright/test';
import { packagesToText, textToPackages } from '../src/lib/packs';
import { fake, watch } from './fake';

test('el precio de un paquete es opcional y no se pierde al editar', () => {
  const t = 'Uno | Un video | $10 USD\nDos | Dos videos\nTres\nCuatro | Foto | video';
  expect(textToPackages(t)).toEqual([{ name: 'Uno', text: 'Un video', price: '$10 USD' }, { name: 'Dos', text: 'Dos videos' }, { name: 'Tres', text: '' }, { name: 'Cuatro', text: 'Foto | video' }]);
  expect(packagesToText(textToPackages(t))).toBe(t);
});
for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 390, 844], ['iPad', 820, 1180], ['computadora', 1280, 800]] as const) {
  test(`los precios salen en su paquete (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await fake(context, { portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Hola', contact_email: 'prueba@example.com', socials: {}, is_published: true, sections: [{ type: 'packages', items: [{ name: 'Uno', text: 'Un video vertical con guion, edición y subtítulos.', price: '$10 USD' }, { name: 'Dos', text: 'Tres videos verticales, cada uno con su gancho.', price: '$20 USD' }, { name: 'Tres', text: 'Dos versiones.' }] }] }] });
    const errs = watch(page);
    await page.goto('/?lang=es');
    await expect(page.locator('.pfx-pack').first()).toContainText('$10 USD');
    await expect(page.locator('.pfx-price')).toHaveCount(2);
    await expect(page.locator('.pfx-packnote')).toHaveText('El uso en anuncios pagados se cobra aparte.');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await expect(page.locator('.pfx-packnote')).toHaveText('Paid ad usage is priced separately.');
    if (process.env.SHOT) { await page.locator('.pfx-packs').scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await page.locator('#servicios').screenshot({ path: `${process.env.SHOT}/pk-${width}.png` }); }
    expect(errs).toEqual([]);
  });
}
