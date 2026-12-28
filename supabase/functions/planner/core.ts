// Lo que se puede probar sin servidor: validaciones y correos del planner.
export const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
export const TOKEN = /^[0-9a-f]{64}$/;
export const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('');
/** Seis números al azar, cada uno sacado de un byte menor de 250 para que todos salgan igual de seguido. */
export function newCode(): string {
  let c = '';
  while (c.length < 6) for (const b of crypto.getRandomValues(new Uint8Array(12))) if (b < 250 && c.length < 6) c += String(b)[String(b).length - 1];
  return c;
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const page = (h: string, body: string) => `<div style="background:#eaded5;padding:28px 14px"><div style="max-width:500px;margin:0 auto;background:#fffaf3;border-radius:20px;padding:30px 26px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;color:#3b2430"><h1 style="margin:0 0 14px;font-family:Georgia,serif;font-weight:400;font-size:29px;line-height:1.15">${h}</h1>${body}</div></div>`;
const p = (t: string) => `<p style="margin:0 0 16px">${t}</p>`;
type Mail = { subject: string; html: string; text: string };

export function codeMail(code: string): Mail {
  const a = 'Escríbelo en la portada de tu planner. Vence en 20 minutos y sirve una sola vez.', b = 'Si no lo pediste, ignora este correo: nadie puede entrar sin el código.';
  return { subject: `${code} es tu código para el planner`, text: `Tu código: ${code}\n\n${a}\n\n${b}`, html: page('Tu código', `<p style="margin:0 0 16px;font-size:38px;font-weight:700;letter-spacing:7px;color:#95556d">${code}</p>${p(a)}<p style="margin:0;font-size:15px;color:#6f5862">${b}</p>`) };
}
export function helloMail(name: string, site: string): Mail {
  const link = `${site}/tarjetas/planner/`, hi = name ? `Hola, ${name}` : 'Hola';
  const s = ['Toca «Que se llene solo»: dile cuántos videos quieres y qué día grabas, y te arma el mes.', 'Pon tus comidas y tus ejercicios en el día que quieras.', 'Abre «Inicio» y haz lo que dice ahí. Una sola cosa a la vez.'];
  const c = 'Entras con este correo desde el teléfono o la computadora, y lo tuyo te sigue. Lo que escribes solo lo ves tú.', d = '¿Te quedaste con una duda? Contéstame este correo.';
  return {
    subject: 'Tu planner ya es tuyo', text: `${hi}. Tu planner ya es tuyo.\n\n${s.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nAbrir mi planner: ${link}\n\n${c}\n\n${d}\n\nDailin`,
    html: page(`${esc(hi)}. Tu planner ya es tuyo.`, `${p('Para empezar, tres cositas:')}<ol style="margin:0 0 18px;padding-left:22px">${s.map((x) => `<li style="margin-bottom:8px">${x}</li>`).join('')}</ol><p style="margin:0 0 20px"><a href="${link}" style="display:inline-block;background:#95556d;color:#ffffff;text-decoration:none;font-weight:700;border-radius:26px;padding:14px 26px">Abrir mi planner</a></p>${p(c)}${p(d)}<p style="margin:0">Dailin</p>`)
  };
}
