import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fake, watch, type Tables } from './fake';

const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const FILE = 'https://www.googleapis.com/auth/drive.file';
const row = (id: string) => ({ id, filename: `${id}.mp4`, project_name: 'Zoo', kind: 'video', is_final: false, archived_at: null, drive_file_id: `drive-${id}`, duration_seconds: 2, width: 1080, height: 1920, thumbnail: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' });
const DATA: Tables = { media_assets: [row('uno'), row('dos')] };

for (const [name, width, height] of [['iPhone', 390, 844], ['iPad', 820, 1180], ['iPhone chico', 320, 640], ['computadora', 1280, 800]] as const) {
  test(`clips subidos directo a Drive: pide el permiso y sigue, sin el clip borrado (${name})`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await fake(context, DATA);
    let scope = FILE;
    const asked: string[] = [];
    await context.exposeFunction('pidio', (s: string) => { asked.push(s); });
    await context.addInitScript(() => {
      localStorage.setItem('dc-drive-linked', '1');
      (window as unknown as { google: unknown }).google = { accounts: { oauth2: { initCodeClient: (c: { scope: string; callback: (r: { code: string }) => void }) => ({ requestCode: () => { (window as unknown as { pidio: (s: string) => void }).pidio(c.scope); c.callback({ code: 'x' }); } }) } } };
    });
    await context.route('https://mock.supabase.co/functions/v1/drive-auth', (r) => {
      if (r.request().method() === 'POST' && r.request().postDataJSON()?.action === 'exchange') scope = `${FILE} https://www.googleapis.com/auth/drive.readonly`;
      return r.fulfill({ status: 200, headers: H, json: { access_token: 't', expires_in: 3600, scope, permanent: true } });
    });
    const body = readFileSync('tests/media/pantalla.mp4');
    await context.route('https://www.googleapis.com/**', (r) => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: H, body: '' });
      const u = r.request().url();
      if (!u.includes('alt=media')) return r.fulfill({ status: 200, headers: H, json: { files: [] } });
      // Sin el permiso amplio Google contesta 404 a todo; con él, solo al que ya no existe.
      if (!scope.includes('readonly') || u.includes('drive-dos')) return r.fulfill({ status: 404, headers: H, body: '' });
      return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'video/mp4' }, body });
    });
    const errs = watch(page);
    await page.goto('/centro/montaje?p=Zoo');
    await page.getByRole('button', { name: /^Editar por mí/ }).click();
    const give = page.getByRole('button', { name: 'Dar permiso y seguir' });
    await expect(give).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('(404)')).toHaveCount(0);
    await expect(give).toBeInViewport();
    const box = (await give.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/permiso-${width}.png` });
    await give.click();
    await expect.poll(() => asked.length).toBe(1);
    expect(asked[0]).toContain('drive.readonly');
    await expect(page.getByText('Un clip ya no existe. Seguí sin él.')).toBeVisible({ timeout: 40_000 });
    await expect(page.locator('.desk')).toBeAttached({ timeout: 40_000 });
    await expect(give).toHaveCount(0);
    expect(errs.filter((e) => !/404/.test(e))).toEqual([]);
  });
}
