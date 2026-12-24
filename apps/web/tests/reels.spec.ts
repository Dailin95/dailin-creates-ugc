import { expect, test } from '@playwright/test';
import { fake, watch, type Tables } from './fake';

const D: Tables = {
  portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Hola', contact_email: 'prueba@example.com', socials: {}, sections: [], is_published: true }],
  portfolio_items: [{ id: 'a', title: 'Daisy, de la caja al spray', title_en: 'Daisy, from box to spritz', description: 'Muestra propia, no pagada', brand_name: null, category: 'Perfumes', media_path: 'site/colecciones/reel-daisy.mp4', media_kind: 'video', is_published: true, sort_order: 0 }]
};
for (const [lang, title, note] of [['es', 'Daisy, de la caja al spray', 'Muestra propia, no pagada'], ['en', 'Daisy, from box to spritz', 'Self-made sample, not sponsored']] as const) {
  test(`un reel con producto propio lleva su aviso y se abre (${lang})`, async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await fake(context, D);
    const errs = watch(page);
    await page.goto(`/?lang=${lang}`);
    const card = page.locator('.pfx-phones .pfx-phone').first();
    await expect(card).toContainText(title);
    await expect(card).toContainText(note);
    await card.click();
    await expect(page.locator('.pfx-box video')).toHaveAttribute('src', /reel-daisy\.mp4$/);
    expect(errs).toEqual([]);
  });
}
