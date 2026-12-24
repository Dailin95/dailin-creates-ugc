import { expect, test } from '@playwright/test';
import { fake, watch } from './fake';

const it = (id: string, title: string, media_path: string, media_kind: string) => ({ id, title, title_en: null, description: 'Concepto con IA', brand_name: null, category: 'Serie animada en producción', media_path, media_kind, is_published: true });
const DATA = {
  portfolio_settings: [{ display_name: 'Dailin Creates UGC', headline: 'UGC', bio: 'Hola', contact_email: 'prueba@example.com', socials: {}, sections: [], is_published: true }],
  portfolio_items: [it('v', 'Serie — Uno', 'site/colecciones/delusion-ep1.mp4', 'video'), it('a', 'Serie — Uno', 'site/colecciones/delusion-ep1.webp', 'image'), it('b', 'Serie — Dos', 'site/colecciones/delusion-ep2.webp', 'image')]
};
for (const [width, height] of [[390, 844], [1280, 800]] as const) {
  test(`un capítulo con video se abre desde su portada y el otro sigue en espera (${width})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    const errs = watch(page);
    await page.goto('/?lang=es');
    const eps = page.locator('.pfx-eps li');
    await expect(eps).toHaveCount(2);
    await expect(eps.first()).toContainText('Ver capítulo');
    await expect(eps.first()).toContainText('Capítulo 1');
    await expect(eps.last()).toContainText('Próximamente');
    await expect(page.locator('.pfx-phones')).toHaveCount(0);
    await eps.first().scrollIntoViewIfNeeded();
    if (process.env.SHOT) await page.waitForTimeout(700).then(() => page.screenshot({ path: `${process.env.SHOT}/cap-${width}.png` }));
    await eps.first().getByRole('button').click();
    const v = page.locator('.pfx-box video');
    await expect(v).toHaveAttribute('src', /delusion-ep1\.mp4$/);
    await expect(v).toHaveAttribute('poster', /delusion-ep1\.webp$/);
    expect(errs).toEqual([]);
  });
}
