// El correo con logo, foto, colores y textos de Dailin. Lo usan el planner, «Mi Centro» y Card Studio, y también la pantalla del Centro:
// la vista previa es el mismo correo que sale.
export type Text = { subject: string; title: string; message: string; button: string; signature: string };
export type Saved = Partial<Text> & { off?: boolean };
export type Mails = Record<string, Saved>;
export type Look = { logo?: string; photo?: string; accent?: string; bg?: string };
export type Mail = { subject: string; html: string; text: string };
export type Foot = string | { t: string; url: string };

/** Lo escrito por ella; un campo vacío vuelve al texto original. */
export const textWith = (def: Text, saved?: Saved): Text => {
  const t = { ...def };
  for (const k of Object.keys(t) as (keyof Text)[]) { const v = saved?.[k]; if (typeof v === 'string' && v.trim()) t[k] = v; }
  return t;
};
const hex = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
export const lookWith = (l: Look | null | undefined, base: Look): Required<Look> => ({ logo: l?.logo || base.logo || '', photo: l?.photo ?? '', accent: hex(l?.accent, base.accent ?? '#95556D'), bg: hex(l?.bg, base.bg ?? '#EADED5') });
/** Una imagen guardada en la nube, o una del sitio si empieza con «/». */
export const fileAt = (storage: string, site: string) => (path: string): string => (path.startsWith('/') ? `${site}${path}` : `${storage}/storage/v1/object/public/portfolio/${path.split('/').map(encodeURIComponent).join('/')}`);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Negro o blanco, el que se lea sobre ese color. */
const inkOn = (c: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#3B2430' : '#FFFFFF'; };

type Opts = {
  look: Required<Look>; file: (path: string) => string; link: string; foot: Foot[];
  /** Cómo se llama la marca: texto alternativo del logo y lo que sale si no hay logo. */
  brand: string; showBrand?: boolean;
  /** Lo que se cambia entre llaves: {nombre}, {correo}… Vacío no deja un espacio suelto. */
  vars: Record<string, string>;
  /** Un código o dato en grande. */
  big?: string;
};
export function promail(t: Text, o: Opts): Mail {
  const l = o.look;
  const fill = (s: string) => s.replace(/ ?\{([a-z]+)\}/g, (all, k: string) => (k in o.vars ? (o.vars[k] ? `${all[0] === ' ' ? ' ' : ''}${o.vars[k]}` : '') : all)).trim();
  const paras = fill(t.message).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const sig = fill(t.signature), button = fill(t.button);
  const img = (path: string, css: string, alt: string) => `<img src="${esc(o.file(path))}" alt="${esc(alt)}" style="display:block;border:0;${css}">`;
  const html = `<div style="background:${l.bg};padding:28px 14px"><div style="max-width:520px;margin:0 auto;background:#fffaf3;border-radius:20px;overflow:hidden;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;color:#3b2430">
${l.logo ? `<div style="padding:24px 26px 0">${img(l.logo, 'max-width:170px;max-height:90px;width:auto;height:auto', o.brand)}</div>` : o.showBrand ? `<p style="margin:0;padding:24px 26px 0;font-weight:700">${esc(o.brand)}</p>` : ''}
${l.photo ? `<div style="padding:${l.logo || o.showBrand ? 18 : 0}px 0 0">${img(l.photo, 'width:100%;height:auto', o.brand)}</div>` : ''}
<div style="padding:26px"><h1 style="margin:0 0 16px;font-family:Georgia,serif;font-weight:400;font-size:29px;line-height:1.15">${esc(fill(t.title))}</h1>
${paras.map((x) => `<p style="margin:0 0 16px;overflow-wrap:anywhere">${esc(x).replace(/\n/g, '<br>')}</p>`).join('\n')}
${o.big ? `<p style="margin:0 0 18px;font-size:36px;font-weight:700;letter-spacing:6px">${esc(o.big)}</p>` : ''}
${button && o.link ? `<p style="margin:6px 0 24px"><a href="${esc(o.link)}" style="display:inline-block;background:${l.accent};color:${inkOn(l.accent)};text-decoration:none;font-weight:700;border-radius:26px;padding:14px 26px">${esc(button)}</a></p>` : ''}
${sig ? `<p style="margin:0 0 24px">${esc(sig).replace(/\n/g, '<br>')}</p>` : ''}
<div style="border-top:1px solid #e3d3c8;padding-top:14px;font-size:13px;color:#6f5862">${o.foot.map((x) => `<p style="margin:0 0 6px;overflow-wrap:anywhere">${typeof x === 'string' ? esc(x) : `<a href="${esc(x.url)}" style="color:#6f5862">${esc(x.t)}</a>`}</p>`).join('')}</div></div></div></div>`;
  return {
    subject: fill(t.subject).replace(/[\r\n]+/g, ' ').slice(0, 200), html,
    text: [fill(t.title), ...paras, o.big ?? '', button && o.link ? `${button}: ${o.link}` : '', sig, ...o.foot.map((x) => (typeof x === 'string' ? x : `${x.t}: ${x.url}`))].filter(Boolean).join('\n\n')
  };
}

/** Cuál correo de seguimiento toca hoy según los días desde la compra, o 0. Uno por turno, solo a quien lo pidió; los apagados se saltan. */
export function nextStep(o: { status: string; news: boolean; steps: number; paid_at: string | null }, days: number[], mails: Mails, now = Date.now()): number {
  if (o.status !== 'paid' || !o.news || !o.paid_at) return 0;
  let n = o.steps + 1;
  while (n <= days.length && mails[n]?.off) n++;
  return n <= days.length && now - Date.parse(o.paid_at) >= days[n - 1] * 86_400_000 ? n : 0;
}
