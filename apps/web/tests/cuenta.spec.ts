import { expect, test } from '@playwright/test';
import { fake } from './fake';

const row = (taken_on: string, followers: number, views: number, x: object = {}) => ({ id: taken_on, taken_on, days: 30, followers, new_followers: null, views, viewers: null, reels: null, posts: null, stories: null, ...x });
const T = { account_stats: [row('2026-12-31', 300, 2000, { new_followers: 40, viewers: 500, reels: 1500, posts: 300, stories: 200 }), row('2026-12-01', 250, 1200)] };

for (const w of [320, 390, 820, 1280])
  test(`Resultados enseña los números de la cuenta y los compara (${w})`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: 860 });
    await fake(context, T as never);
    await page.goto('/centro/resultados');
    const c = page.getByRole('region', { name: 'Tu Instagram' });
    await expect(c).toContainText('+50 desde');
    await expect(c).toContainText('De cada 100 vistas, 75 vienen de tus reels');
    await expect(c).not.toContainText('null');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

test('Se guardan números nuevos', async ({ page, context }) => {
  await fake(context, {});
  await page.goto('/centro/resultados');
  await page.getByRole('button', { name: 'Poner números nuevos' }).click();
  await page.getByLabel('Seguidores', { exact: true }).fill('310');
  await page.getByLabel('Vistas', { exact: true }).first().fill('2500');
  const sent = page.waitForRequest((q) => q.method() === 'POST' && q.url().includes('account_stats'));
  await page.getByRole('button', { name: 'Guardar mis números' }).click();
  expect((await sent).postDataJSON()).toMatchObject({ followers: 310, views: 2500, viewers: null });
});
