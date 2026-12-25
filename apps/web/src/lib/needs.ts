// Qué necesita enseñar cada toma animada. Si habla de algo real (un producto, un lugar, una pantalla) y no hay foto de eso,
// no se inventa un fondo: la toma espera la foto, la captura o el video de Dailin. Reglas fijas, sin IA ni costo.
export type NeedKind = 'foto' | 'pantalla' | 'video';
export type Need = { kind: NeedKind; what: string };

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
type Rule = { title?: RegExp; say?: RegExp; how?: RegExp; kind: NeedKind; what: string };
/** La primera que cuadra manda. Los textos se comparan sin acentos ni mayúsculas. */
const RULES: Rule[] = [
  // La cámara del iPhone
  { title: /camara/, say: /cuadricula|ajustes, camara|activas grid/, kind: 'pantalla', what: 'Captura de Ajustes › Cámara con «Grid» prendido.' },
  { title: /camara/, say: /en su lugar/, kind: 'pantalla', what: 'Captura de tu cámara abierta, con la cuadrícula y un producto en el centro.' },
  { title: /camara/, say: /derecho|nivel/, kind: 'pantalla', what: 'Captura de tu cámara con la línea del nivel.' },
  { title: /camara/, say: /bloqueo|no sube y baja/, kind: 'pantalla', what: 'Captura de tu cámara con «AE/AF Lock» arriba.' },
  // Quitarle el fondo a un producto
  { title: /sin fondo/, say: /necesito este producto/, kind: 'foto', what: 'Foto del producto entero, con luz de ventana.' },
  { title: /sin fondo/, say: /pauso/, kind: 'pantalla', what: 'Captura de tu video en pausa.' },
  { title: /sin fondo/, say: /se ve entero/, kind: 'pantalla', what: 'Captura del video en pausa donde el producto se ve entero.' },
  { title: /sin fondo/, say: /linea que brilla|encontro solito/, kind: 'pantalla', what: 'Captura con la línea que brilla alrededor del producto.' },
  { title: /sin fondo/, say: /portada|sin borrar/, kind: 'pantalla', what: 'Captura de tu portada con el producto ya pegado.' },
  // Lugares
  { title: /boynton/, say: /flores/, kind: 'foto', what: 'Foto de las flores, sacada de tu video de esa mañana.' },
  { title: /boynton/, say: /pajaros/, kind: 'foto', what: 'Foto de los pájaros, sacada de tu video de esa mañana.' },
  { title: /wynwood/, say: /calle/, kind: 'foto', what: 'Foto de una calle con color, sacada de tu video de Wynwood.' },
  { title: /wynwood/, say: /paredes|puertas/, kind: 'foto', what: 'Foto de una pared o una puerta pintada, de tu video de Wynwood.' },
  { title: /wynwood/, kind: 'foto', what: 'Foto tuya caminando por Wynwood, sacada de tu video.' },
  // Cuántas tomas salen de una mañana
  { title: /seis minutos/, say: /una sola manana/, kind: 'pantalla', what: 'Captura de tu galería con todos los clips de esa mañana.' },
  { title: /seis minutos/, say: /se repite/, kind: 'foto', what: 'Foto sacada de la toma que se repite o se mueve.' },
  { title: /seis minutos/, say: /una por una/, kind: 'pantalla', what: 'Captura del video ya armado, con sus cortes.' },
  // Red Mile Deli: de su propia página
  { title: /red mile/, say: /panel|manejar sus pedidos/, kind: 'pantalla', what: 'Captura del panel de Red Mile Deli.' },
  { title: /red mile/, say: /un boton|entrara a esta pagina|desde el telefono/, kind: 'pantalla', what: 'Captura de la página de Red Mile Deli en el teléfono.' },
  // Lo que ella misma escribió en sus TOMAS
  { how: /primer video/, kind: 'video', what: 'Tu primer video. Lo subes y escoges el momento.' },
  { how: /videos? de muestra/, kind: 'video', what: 'Uno de tus videos de muestra. Lo subes y escoges el momento.' },
  { how: /your profile/, kind: 'pantalla', what: 'Captura de tu perfil en SideShift, sin correo, teléfono ni dinero.' }
];
const SCREEN = /^(?:grabacion de pantalla|pantalla|screen recording|captura(?: de pantalla)?)\s*:\s*/;
// Una crema dicha de paso no pide foto; hablar de su textura, de «esta crema» o de «la misma crema», sí.
const THING = /\b(crema|perfume|serum|gel|labial|limpiador|producto|parche|espuma|mascarilla)\b/;
const PRODUCT = /\b(?:est[ea]|misma|mismo|mi)\s+(crema|perfume|serum|gel|labial|limpiador|producto|parche|espuma|mascarilla)\b/;

export function needOf(title: string, say: string, how: string, branded = false): Need | null {
  const [t, s, h] = [title, say, how].map(plain);
  const r = RULES.find((x) => (!x.title || x.title.test(t)) && (!x.say || x.say.test(s)) && (!x.how || x.how.test(h)));
  if (r) return { kind: r.kind, what: r.what };
  // Una marca inventada ya trae sus propias fotos.
  if (branded) return null;
  if (SCREEN.test(h)) {
    const what = how.replace(/^[^:]+:\s*/, '').trim();
    return { kind: 'pantalla', what: `Captura o grabación de pantalla: ${what}` };
  }
  const p = (/\btextura\b/.test(s) ? THING : PRODUCT).exec(s)?.[1];
  if (p) return { kind: 'foto', what: /textura/.test(s) ? `Foto de cerca de la textura: ${p}.` : `Foto del producto del que hablas: ${p}.` };
  return null;
}

/** Las fotos de una marca que van con lo que dice esa frase. Si ninguna va, la toma sale con letras y color. */
const BRAND: [RegExp, RegExp][] = [
  [/empaque|logo|identidad|marca|packag|brand|detalle/, /packaging|cajas|lazo/],
  [/food truck|colores|calle|truck/, /truck|events/],
  [/hambre|comida|fotografia|plato|sandwich|pastrami|menu|food|hungry/, /hero|pastrami|food|breakfast/],
  [/caja|regal|box|gift/, /cajas|lazo/],
  [/sabor|brownie|flavor/, /sabor|hero/]
];
export function brandPics(frames: string[], say: string): string[] {
  const s = plain(say);
  return [...new Set(BRAND.filter(([a]) => a.test(s)).flatMap(([, f]) => frames.filter((x) => f.test(x))))];
}
