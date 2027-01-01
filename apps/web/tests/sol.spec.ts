import { expect, test } from '@playwright/test';
import { fake } from './fake';

const img = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const items = ['uno', 'dos', 'tres', 'cuatro', 'cinco'].map((id) => ({ id, img, title: `Foto ${id}` }));
const T = (look?: string) => ({ visual_dna: [{ done: ['uno'], items }], settings: look ? [{ language: 'es', preferences: { look } }] : [] });

test('el Centro abre en «Sol de ventana» y el inicio enseña las fotos que faltan', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fake(context, T() as never);
  await page.goto('/centro');
  await expect(page.locator('html')).toHaveAttribute('data-look', 'sol');
  const card = page.getByRole('region', { name: 'Tus fotos nuevas' });
  await expect(card).toContainText('Llevas 1 de 5');
  await expect(card.locator('.fotos-row a')).toHaveCount(3);
  await expect(card.locator('.fotos-row a').first()).toContainText('Foto dos');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('quien guardó «Cielo» lo conserva y se puede cambiar en Ajustes', async ({ page, context }) => {
  await fake(context, T('cielo') as never);
  await page.goto('/centro/ajustes');
  await expect(page.locator('html')).toHaveAttribute('data-look', 'cielo');
  await page.getByRole('button', { name: 'Sol de ventana' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-look', 'sol');
});
