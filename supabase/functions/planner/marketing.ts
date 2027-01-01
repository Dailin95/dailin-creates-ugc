// El plan de correos para quienes entraron al planner y pidieron novedades. Lo usan la función y la pantalla del Centro,
// así que la vista previa es el mismo correo que sale.
export type Text = { subject: string; title: string; message: string; button: string; signature: string };
export type Saved = Partial<Text> & { off?: boolean };
export type Mails = Record<string, Saved>;
export type Look = { logo?: string; photo?: string; accent?: string; bg?: string };
export type Step = { when: string; goal: string; link: string; text: Text };

const SITE = 'https://creates.thelaunchera.com';
const sign = 'Dailin';
/** Días que se esperan: el primero desde que pidió novedades, los demás desde el correo anterior. */
export const GAP = [1, 3, 4, 7];
export const PLAN: Step[] = [
  {
    when: 'Al día siguiente de entrar', goal: 'Que lo abra otra vez y llene su mes', link: `${SITE}/tarjetas/planner/`,
    text: {
      subject: 'Tu mes se llena en un minuto', title: 'No lo llenes a mano', button: 'Llenar mi mes', signature: sign,
      message: 'Hola {nombre}:\n\nYa tienes tu planner. Lo primero que yo haría es dejar que se llene solo.\n\nEn «Inicio», toca «Que se llene solo». Le dices cuántos videos quieres a la semana y qué día grabas, y te pone el mes completo.\n\nSi algo no te gusta, lo deshaces con un toque.'
    }
  },
  {
    when: '3 días después', goal: 'Que lo use para organizar su semana', link: `${SITE}/tarjetas/planner/`,
    text: {
      subject: 'No tienes que grabar todos los días', title: 'Un día para grabar. Uno.', button: 'Escoger mi día', signature: sign,
      message: 'Hola {nombre}:\n\nYo junto varios videos en el mismo día. Me arreglo una vez, pongo el trípode una vez y grabo todo seguido.\n\nLos demás días quedan para editar y publicar, con calma.\n\nEn tu planner escoge tu día de grabar. Y para ese día, pon la comida más rápida que tengas.'
    }
  },
  {
    when: '4 días después', goal: 'Que te conteste y te siga en Instagram', link: 'https://www.instagram.com/dailincreatesugc',
    text: {
      subject: '¿Qué tienes en tu casa para grabar?', title: 'Cuéntame una cosa', button: 'Ver cómo hago los míos', signature: sign,
      message: 'Hola {nombre}:\n\nPara empezar en UGC no hace falta que una marca te mande nada. Se empieza con algo que ya usas.\n\nContéstame este correo con una sola cosa: ¿qué producto tienes en tu casa que te gustaría grabar? Lo leo yo.\n\nEn Instagram voy enseñando cómo hago mis videos, paso por paso.'
    }
  },
  {
    when: '7 días después', goal: 'Que conozca «Mi Centro», lo que vendes', link: `${SITE}/mi-centro/`,
    text: {
      subject: 'Cuando el planner se te quede corto', title: 'Así organizo todo lo demás', button: 'Ver Mi Centro', signature: sign,
      message: 'Hola {nombre}:\n\nEl planner es para tu mes. Para los guiones, las marcas, las fechas y los pagos yo uso mi Centro, todo en un solo lugar.\n\nHay uno para ti: empieza vacío y es solo tuyo. Se paga una sola vez, sin mensualidad.\n\nSi con el planner te va bien, quédate con el planner. Sigue siendo gratis.'
    }
  }
];
/** El último correo ofrece «Mi Centro»: espera a que la venta esté abierta. */
export const SALE_STEP = 4;

type Who = { news: boolean; verified_at: string | null; news_at: string | null; mail_step: number; mail_at: string | null };
/** Qué correo toca hoy (1 a 4) o 0. Uno a la vez, solo a quien pidió novedades; los apagados se saltan. */
export function due(p: Who, mails: Mails, sale: boolean, now = Date.now()): number {
  if (!p.news || !p.verified_at) return 0;
  let n = p.mail_step + 1;
  while (n <= PLAN.length && mails[n]?.off) n++;
  if (n > PLAN.length || (n === SALE_STEP && !sale)) return 0;
  const from = Math.max(Date.parse(p.mail_at ?? '') || 0, Date.parse(p.news_at ?? p.verified_at) || 0);
  return now - from >= GAP[n - 1] * 86_400_000 ? n : 0;
}

/** Lo escrito por ella; un campo vacío vuelve al texto original. */
export const textOf = (n: number, mails: Mails): Text => {
  const t = { ...PLAN[n - 1].text };
  for (const k of Object.keys(t) as (keyof Text)[]) { const v = mails[n]?.[k]; if (typeof v === 'string' && v.trim()) t[k] = v; }
  return t;
};
const hex = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
export const lookOf = (l: Look | null | undefined) => ({ logo: l?.logo ?? '', photo: l?.photo ?? '', accent: hex(l?.accent, '#95556D'), bg: hex(l?.bg, '#EADED5') });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Negro o blanco, el que se lea sobre ese color. */
const inkOn = (c: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#3B2430' : '#FFFFFF'; };

export function planMail(n: number, mails: Mails, look: Look, o: { name: string; bye: string; address: string; file: (path: string) => string }): { subject: string; html: string; text: string } {
  const t = textOf(n, mails), l = lookOf(look), link = PLAN[n - 1].link;
  // Sin nombre no queda «Hola :» ni un espacio suelto.
  const fill = (s: string) => s.replace(/ ?\{nombre\}/g, o.name ? ` ${o.name}` : '').trim();
  const paras = fill(t.message).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const why = 'Te escribo porque marcaste que querías ideas y novedades en el planner.';
  const sig = fill(t.signature);
  const img = (path: string, css: string, alt: string) => `<img src="${esc(o.file(path))}" alt="${alt}" style="display:block;border:0;${css}">`;
  const html = `<div style="background:${l.bg};padding:28px 14px"><div style="max-width:520px;margin:0 auto;background:#fffaf3;border-radius:20px;overflow:hidden;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;color:#3b2430">
${l.logo ? `<div style="padding:24px 26px 0">${img(l.logo, 'max-width:170px;max-height:90px;width:auto;height:auto', 'Dailin Creates')}</div>` : ''}
${l.photo ? `<div style="padding:${l.logo ? 18 : 0}px 0 0">${img(l.photo, 'width:100%;height:auto', 'Dailin')}</div>` : ''}
<div style="padding:26px"><h1 style="margin:0 0 16px;font-family:Georgia,serif;font-weight:400;font-size:29px;line-height:1.15">${esc(fill(t.title))}</h1>
${paras.map((x) => `<p style="margin:0 0 16px">${esc(x).replace(/\n/g, '<br>')}</p>`).join('\n')}
<p style="margin:6px 0 24px"><a href="${esc(link)}" style="display:inline-block;background:${l.accent};color:${inkOn(l.accent)};text-decoration:none;font-weight:700;border-radius:26px;padding:14px 26px">${esc(fill(t.button))}</a></p>
<p style="margin:0 0 24px">${esc(sig).replace(/\n/g, '<br>')}</p>
<div style="border-top:1px solid #e3d3c8;padding-top:14px;font-size:13px;color:#6f5862"><p style="margin:0 0 6px">${why}</p><p style="margin:0 0 6px"><a href="${esc(o.bye)}" style="color:#6f5862">Darme de baja</a></p><p style="margin:0">${esc(o.address)}</p></div></div></div></div>`;
  return { subject: fill(t.subject).replace(/[\r\n]+/g, ' '), html, text: [fill(t.title), ...paras, `${fill(t.button)}: ${link}`, sig, why, `Darme de baja: ${o.bye}`, o.address].join('\n\n') };
}
