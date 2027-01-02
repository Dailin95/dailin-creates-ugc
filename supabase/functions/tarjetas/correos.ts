// Los correos de Card Studio, en español y en inglés según la compra. Los usan la función y la pantalla del Centro.
import { type Look, lookWith, type Mail, type Mails, nextStep, promail, type Text, textWith } from '../_shared/promail.ts';

const SITE = 'https://creates.thelaunchera.com';
export type Lang = 'es' | 'en';
/** El logo de Pop & Peel viene puesto; ella lo puede cambiar. */
export const BASE: Look = { accent: '#3B1A26', bg: '#FBDFE4', logo: '/tarjetas/logo-correo.png' };
export type Step = { when: string; goal: string } & Record<Lang, Text>;
const signature = 'Pop & Peel Studio';
export const STEPS: Step[] = [
  {
    when: 'Al comprar', goal: 'El enlace de su tarjeta. Le llega a todas y no se puede apagar',
    es: { subject: 'Tu tarjeta está lista: {tarjeta}', title: 'Tu tarjeta está lista', button: 'Abrir mi tarjeta', signature, message: '{tarjeta}\n\nEl botón abre su enlace privado. Mándalo por WhatsApp, mensaje o correo: se abre en el teléfono, sin descargar nada.\n\nCualquiera que tenga el enlace puede verla, así que compártelo solo con quien quieras.' },
    en: { subject: 'Your card is ready: {tarjeta}', title: 'Your card is ready', button: 'Open my card', signature, message: '{tarjeta}\n\nThe button opens its private link. Send it by WhatsApp, text or email: it opens on the phone, with nothing to download.\n\nAnyone with the link can see it, so share it only with the people you choose.' }
  },
  {
    when: '3 días después', goal: 'Que la mande, y que te escriba si algo no salió bien',
    es: { subject: '¿Ya mandaste tu tarjeta?', title: '¿Ya la mandaste?', button: 'Abrir mi tarjeta', signature, message: 'Hola:\n\nTu tarjeta «{tarjeta}» sigue en tu enlace privado, lista para mandar.\n\nAntes de enviarla, ábrela tú primero con el sonido encendido. Así la ves como la va a ver quien la reciba.\n\nSi algo no se abre o no salió como querías, contesta este correo y lo revisamos.' },
    en: { subject: 'Have you sent your card yet?', title: 'Have you sent it yet?', button: 'Open my card', signature, message: 'Hi,\n\nYour card “{tarjeta}” is still at your private link, ready to send.\n\nBefore you share it, open it yourself with the sound on. That way you see exactly what they will see.\n\nIf something won’t open or didn’t come out the way you wanted, reply to this email and we’ll look into it.' }
  },
  {
    when: '21 días después', goal: 'Que haga otra tarjeta. Espera si cierras la venta',
    es: { subject: '¿A quién le toca la próxima?', title: '¿A quién le toca la próxima?', button: 'Hacer otra tarjeta', signature, message: 'Hola:\n\nCumpleaños, bodas, baby shower, graduación. Siempre hay una fecha cerca.\n\nEscoges la ocasión, pones tus fotos y tus palabras, y la ves completa antes de pagar.\n\nEste es el último correo de esta serie.' },
    en: { subject: 'Who gets the next one?', title: 'Who gets the next one?', button: 'Make another card', signature, message: 'Hi,\n\nBirthdays, weddings, baby showers, graduations. There’s always a date coming up.\n\nPick the occasion, add your photos and your words, and see it in full before you pay.\n\nThis is the last email in this series.' }
  }
];
const DAYS = [3, 21];
/** El último correo lleva a la tienda: espera si la venta está cerrada. */
export function due(o: Parameters<typeof nextStep>[0], mails: Mails, open: boolean, now?: number): number {
  const n = nextStep(o, DAYS, mails, now);
  return n === 2 && !open ? 0 : n;
}
/** Dónde se guarda lo que ella escribe: «1» en español, «1en» en inglés. */
export const keyOf = (n: number, lang: Lang) => `${n}${lang === 'en' ? 'en' : ''}`;
export type Who = { id: string; title: string; token: string; lang: string; amount_cents: number; currency: string; is_free: boolean };

export function cardMail(n: number, o: Who, c: { mails: Mails; look: Look; address: string; file: (p: string) => string }): Mail {
  const lang: Lang = o.lang === 'en' ? 'en' : 'es', es = lang === 'es';
  const link = `${SITE}/tarjetas/ver/?t=${o.token}`;
  const paid = o.is_free ? '' : ` · ${es ? 'Pagado' : 'Paid'} ${new Intl.NumberFormat(es ? 'es-US' : 'en-US', { style: 'currency', currency: o.currency }).format(o.amount_cents / 100)}`;
  return promail(textWith(STEPS[n][lang], c.mails[keyOf(n, lang)]), {
    look: lookWith(c.look, BASE), file: c.file, link: n === 2 ? `${SITE}/tarjetas/` : link, brand: 'Pop & Peel Studio', vars: { tarjeta: o.title },
    // El enlace va siempre escrito, aunque ella cambie el texto: es lo que se compró.
    foot: n === 0
      ? [{ t: link, url: link }, `${es ? 'Pedido' : 'Order'} ${o.id.slice(0, 8).toUpperCase()}${paid}`, `${es ? 'Ayuda' : 'Help'}: hello@thelaunchera.com`, { t: es ? 'Condiciones y reembolsos' : 'Terms and refunds', url: `${SITE}/tarjetas/condiciones/?l=${lang}` }]
      : [es ? 'Te escribimos porque marcaste que querías ideas y novedades al comprar.' : 'You’re getting this because you asked for ideas and news when you bought your card.', { t: es ? 'Darme de baja' : 'Unsubscribe', url: `${SITE}/tarjetas/baja/?t=${o.token}&l=${lang}` }, c.address]
  });
}
