// Los correos de «Mi Centro». Los usan la función y la pantalla del Centro: la vista previa es el mismo correo que sale.
import { type Look, lookWith, type Mail, type Mails, nextStep, promail, type Text, textWith } from '../_shared/promail.ts';

const SITE = 'https://creates.thelaunchera.com';
const APP = `${SITE}/mi-centro/app/centro`;
const HELP = 'Ayuda: hello@thelaunchera.com';
const signature = 'Dailin';
export const BASE: Look = { accent: '#1B2B4B', bg: '#EAF1FA' };
export type Step = { when: string; goal: string; link: string; text: Text };
/** El primero es la entrega de lo que compró: sale siempre. Los demás, solo a quien marcó la casilla. */
export const STEPS: Step[] = [
  {
    when: 'Al comprar', goal: 'Su acceso. Le llega a todas y no se puede apagar', link: `${APP}/login/?nueva=1`,
    text: {
      subject: 'Tu Centro ya está abierto', title: 'Tu Centro ya está abierto', button: 'Abrir mi Centro', signature,
      message: 'Hola {nombre}:\n\nGracias por estar aquí. Tu Centro es solo tuyo: empieza vacío y nadie más ve lo que pongas.\n\n1. Abre tu Centro con el botón de abajo.\n2. Escribe este correo: {correo}\n3. Te llega un código. Con él creas tu contraseña.\n4. En el teléfono, agrégalo a tu pantalla de inicio para abrirlo como una app.\n\nLo primero que haría: entra a «Mi cerebro» y escribe tres cosas sobre ti. De ahí sale todo lo demás.'
    }
  },
  {
    when: '2 días después', goal: 'Que lo empiece a usar sin llenarlo todo', link: `${APP}/guiones`,
    text: {
      subject: 'Tu primera semana, sin llenarlo todo', title: 'No tienes que llenarlo todo hoy', button: 'Escribir mi primer guion', signature,
      message: 'Hola {nombre}:\n\nUn Centro vacío puede asustar. Con esto alcanza para la primera semana:\n\n1. En «Mi cerebro», escribe cómo hablas y a quién le hablas.\n2. Guarda un guion. Uno.\n3. Ponle fecha en el calendario: un día para grabar y otro para publicar.\n4. Ábrelo en el teleprompter y grábalo ahí mismo.\n\nCuando ese video salga, el segundo ya tiene su lugar.'
    }
  },
  {
    when: '5 días después', goal: 'Que conecte su equipo con Claude', link: `${APP}/conectar`,
    text: {
      subject: 'Que Claude trabaje en tu Centro', title: 'Tu equipo trabaja con tu propio Claude', button: 'Conectar mi equipo', signature,
      message: 'Hola {nombre}:\n\nEn «Tu equipo» están las instrucciones de Alma, Maya, Cleo, Nova y Vera. Tú las conectas con tu cuenta de Claude y ellas te dejan ideas, guiones y correos por aprobar.\n\n1. En tu Centro, abre «Tu equipo» y toca «Conectar con Claude».\n2. Copia tu enlace secreto y pégalo en Claude, en Conectores.\n3. Copia las instrucciones y pídele: «Alma, dame tres ideas para esta semana».\n\nNada se publica solo. Todo espera tu aprobación.'
    }
  },
  {
    when: '10 días después', goal: 'Que vea su mes completo y te cuente cómo le va', link: `${APP}/plan-del-mes`,
    text: {
      subject: 'Tu mes en una sola pantalla', title: '¿Ya viste tu mes completo?', button: 'Ver mi mes', signature,
      message: 'Hola {nombre}:\n\nCuando tengas unos cuantos guiones, abre «Plan del mes». Ahí ves todos tus posts por semana, con sus portadas, y los mueves de día si algo cambió.\n\nY si un mes se te complica, archiva lo que no va. No se borra: lo devuelves cuando quieras.\n\nEste es el último correo de esta serie. Si algo no te funciona, contéstame aquí y lo leo.'
    }
  }
];
const DAYS = [2, 5, 10];
export const due = (o: Parameters<typeof nextStep>[0], mails: Mails, now?: number): number => nextStep(o, DAYS, mails, now);
export type Who = { id: string; email: string; name: string; token: string; amount_cents: number; currency: string; is_free: boolean };
const money = (cents: number, currency: string) => new Intl.NumberFormat('es-US', { style: 'currency', currency }).format(cents / 100);

/** `n` 0 es la bienvenida; 1 a 3, el seguimiento, con baja y dirección postal. */
export function saleMail(n: number, o: Who, c: { mails: Mails; look: Look; address: string; file: (p: string) => string }): Mail {
  return promail(textWith(STEPS[n].text, c.mails[n]), {
    look: lookWith(c.look, BASE), file: c.file, link: STEPS[n].link, brand: 'Mi Centro', showBrand: true, vars: { nombre: o.name, correo: o.email },
    // Con qué correo entra va siempre, aunque ella cambie el texto.
    foot: n === 0
      ? [`Entras con este correo: ${o.email}`, `Pedido ${o.id.slice(0, 8).toUpperCase()}${o.is_free ? '' : ` · Pagaste ${money(o.amount_cents, o.currency)}, una sola vez`}`, HELP, { t: 'Condiciones', url: `${SITE}/mi-centro/condiciones/` }]
      : ['Te escribo porque marcaste que querías ideas y novedades al comprar.', { t: 'Darme de baja', url: `${SITE}/mi-centro/baja/?t=${o.token}` }, c.address]
  });
}
/** Código para entrar. Lo pidió ella en la pantalla de entrada. */
export const codeMail = (code: string, look: Look, file: (p: string) => string): Mail => promail(
  { subject: 'Tu código para entrar a tu Centro', title: 'Tu código para entrar', message: 'Escríbelo en la pantalla de entrada y crea tu contraseña. Vence en una hora y sirve una sola vez.\n\nSi no lo pediste, ignora este correo: tu cuenta sigue igual.', button: '', signature: '' },
  { look: lookWith({ ...look, photo: '' }, BASE), file, link: '', brand: 'Mi Centro', showBrand: true, vars: {}, big: code, foot: [HELP] }
);
