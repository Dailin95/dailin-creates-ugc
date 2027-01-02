// El plan de correos para quienes entraron al planner y pidieron novedades. Lo usan la función y la pantalla del Centro,
// así que la vista previa es el mismo correo que sale.
import { lookWith, type Look, type Mails, promail, type Text, textWith } from '../_shared/promail.ts';
export type { Look, Mails, Text } from '../_shared/promail.ts';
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

export const textOf = (n: number, mails: Mails): Text => textWith(PLAN[n - 1].text, mails[n]);
export const BASE: Look = { accent: '#95556D', bg: '#EADED5' };
export const lookOf = (l: Look | null | undefined) => lookWith(l, BASE);

export function planMail(n: number, mails: Mails, look: Look, o: { name: string; bye: string; address: string; file: (path: string) => string }): { subject: string; html: string; text: string } {
  return promail(textOf(n, mails), {
    look: lookOf(look), file: o.file, link: PLAN[n - 1].link, brand: 'Dailin Creates', vars: { nombre: o.name },
    foot: ['Te escribo porque marcaste que querías ideas y novedades en el planner.', { t: 'Darme de baja', url: o.bye }, o.address]
  });
}
