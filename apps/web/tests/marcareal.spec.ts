import { expect, test } from '@playwright/test';
import { fake, watch } from './fake';

const it = (n: number, shot: string, en: string) => ({ id: `g${n}`, title: `Temporada Glossy — ${shot}`, title_en: en, description: 'Concepto con IA, sin afiliación con la marca', brand_name: null, category: 'Skincare y belleza', media_path: `site/colecciones/glossy-${n}.webp`, media_kind: 'image', is_published: true, sort_order: n });
const DATA = {
  portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Hola', contact_email: 'prueba@example.com', socials: {}, sections: [], is_published: true }],
  portfolio_items: [it(1, 'Portada', 'Cover'), it(2, 'Textura', 'Texture'), it(3, 'Tonos', 'Shades'), it(4, 'Cierre', 'Closing')]
};
for (const [lang, width, note] of [['es', 390, 'Concepto creado con IA, sin afiliación con la marca'], ['en', 1280, 'AI-created concept, not affiliated with the brand']] as const) {
  test(`un concepto con marca real lleva su aviso (${lang})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 844 });
    await fake(context, DATA);
    const errs = watch(page);
    await page.goto(`/?lang=${lang}`);
    const col = page.locator('.pfx-col', { hasText: 'Temporada Glossy' });
    await expect(col.locator('.pfx-col-h p')).toContainText(note);
    await expect(col.locator('.pfx-shot')).toHaveCount(4);
    // La marca real solo sale junto a su aviso, nunca en «La edición creativa».
    await expect(page.locator('img[src*="glossy-"]')).toHaveCount(4);
    await col.scrollIntoViewIfNeeded();
    if (process.env.SHOT) await page.waitForTimeout(1200).then(() => page.screenshot({ path: `${process.env.SHOT}/glossy-${width}.png` }));
    await col.locator('.pfx-shot').first().click();
    await expect(page.locator('.pfx-box img')).toHaveAttribute('src', /glossy-1\.webp$/);
    expect(errs).toEqual([]);
  });
}
