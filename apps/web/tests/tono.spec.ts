import { expect, test } from '@playwright/test';
import { sideOf, spokenText, tonesOf, withTones } from '../src/lib/scriptSections';
import { fake, watch } from './fake';

const BODY = `GUION
Cero dólares.
Te lo digo porque casi nadie lo cuenta.
Un sí.
Un sí de verdad.

EDICIÓN
Cortes limpios.

VOZ
Esto es lo que he ganado → Rápido y segura
Cero dólares → Bajito, después de una pausa
Un sí → Sube, contenta
Un sí de verdad → Lento
Una frase que ya no está → No sale

POST
Mi primer número
Caption: Hola`;
const S = { id: '00000000-0000-4000-8000-000000000001', title: 'Mis números', hook: 'Esto es lo que he ganado con UGC.', body: BODY, cta: null, language: 'es', teleprompter_wpm: 140 };

test('el tono sale en su frase y nunca en lo que se dice', () => {
  expect(spokenText(BODY)).toBe('Cero dólares.\nTe lo digo porque casi nadie lo cuenta.\nUn sí.\nUn sí de verdad.');
  expect(sideOf(BODY)?.post).toBe('Mi primer número');
  const x = withTones(`${S.hook}\n\n${spokenText(BODY)}`, tonesOf(BODY)).filter((l) => l.line);
  expect(x.map((l) => l.how)).toEqual(['Rápido y segura', 'Bajito, después de una pausa', null, 'Sube, contenta', 'Lento']);
  expect(withTones('Hola\n\nadiós', [])).toEqual([{ line: 'Hola', how: null }, { line: '', how: null }, { line: 'adiós', how: null }]);
});
for (const [name, width, height] of [['iPhone chico', 320, 640], ['iPhone', 393, 852], ['iPad', 820, 1180], ['computadora', 1280, 850]] as const) {
  test(`el teleprompter enseña el tono (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, { scripts: [S], studio_pieces: [], calendar_items: [] });
    const errs = watch(page);
    await page.goto(`/centro/teleprompter?s=${S.id}`);
    await expect(page.locator('.sct-tone')).toHaveText(['Rápido y segura', 'Bajito, después de una pausa', 'Sube, contenta', 'Lento']);
    await page.locator('.sct-tone').nth(1).scrollIntoViewIfNeeded();
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/tono-${width}.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errs).toEqual([]);
  });
}
