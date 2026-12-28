import { SALE } from './edicion';
import { supabase } from './supabase';
import type { VideoType } from './recipes';

/**
 * Fórmulas sacadas de los videos que le gustan a Dailin (22 dic 2026). Se toma la estructura, nunca el texto ni la marca del otro video.
 * Las agentes leen lo mismo en shared/REFERENCIAS-HOOKS.md. Si cambias algo aquí, cámbialo allá.
 * «{x}» es lo que ella escribe: el producto, la app o el tema.
 */
type Shot = { s: number; angle: string; act: string };
export type Formula = {
  id: string;
  name: string;
  /** Por qué engancha, en una frase. */
  why: string;
  from: string;
  url: string;
  type: VideoType;
  skills: string[];
  /** Sale tu cara o basta con tus manos y tu voz. */
  face: boolean;
  /** Titular en Montaje: pequeño todo el video, grande al inicio o ninguno (el texto va por toma). */
  title: 'fijo' | 'inicio' | 'no';
  /** Qué escribe ella en «{x}». */
  ask: string;
  hooks: string[];
  /** Lo que se dice o se lee, una frase por renglón. */
  lines: string[];
  shots: Shot[];
  prep: string;
  text: string;
  cut: string;
  sound: string;
  keys: string;
  cta: string;
};

export const FORMULAS: Formula[] = [
  {
    id: 'hago-ves', name: 'Lo que hago / lo que ves', why: 'Muestra el truco sencillo y enseguida el resultado bonito. Se entiende sin sonido.',
    from: '@valerria.ugc', url: 'https://www.instagram.com/reel/DhG5NtaNneW/', type: 'detras', skills: ['dc-herk-edit-kit', 'dc-frontend-design'], title: 'no', face: false, ask: 'Producto',
    hooks: ['Lo que hago / lo que ves', 'Así se ve en mi piso. Así se ve en el video.', 'La parte que nadie te enseña de este video'],
    lines: ['Lo que hago', 'Lo que ves'],
    prep: 'Teléfono en el piso o apoyado, cerca de una ventana. Una manta o tela lisa debajo.',
    shots: [{ s: 2, angle: 'Abierto, desde el lado', act: 'Se ve tu espacio normal: pones la manta y lanzas {x} suave hacia arriba.' }, { s: 1.5, angle: 'Desde abajo, muy cerca', act: '{x} cae en tu mano frente a la cámara, con la luz de la ventana.' }, { s: 2, angle: 'Detalle', act: 'Giras {x} despacio para que se vea la etiqueta y la textura.' }],
    text: '«Lo que hago» en la primera toma y «Lo que ves» en las demás. Letra blanca gruesa, en el mismo lugar.', cut: 'Corta justo cuando {x} sale de tu mano y sigue cuando cae en la otra toma (match cut).', sound: 'Sonido real de la mano al atrapar {x}.', keys: 'hago, ves', cta: '¿Quieres que te enseñe otro truco?'
  },
  {
    id: 'sin-casa-perfecta', name: 'Prueba de que no necesitas…', why: 'Quita la excusa más común y lo demuestra con tu propio espacio. Es la que más se parece a tu historia.',
    from: '@adamska_ugc', url: 'https://www.instagram.com/reel/DgIvY3MINEv/', type: 'detras', skills: ['dc-herk-edit-kit', 'dc-theme-factory', 'dc-frontend-design'], title: 'fijo', face: true, ask: 'Producto',
    hooks: ['Prueba de que no necesitas una casa perfecta para grabar bonito', 'Este video lo grabé en una esquina de mi casa', 'No tengo estudio. Tengo una pared blanca.'],
    lines: ['Empecé con lo que ya tenía en casa.', 'Una tela blanca, la luz de la ventana y mi teléfono.', 'Y así quedó.'],
    prep: 'Tela o cartulina blanca, ventana, trípode. Deja que se vea el desorden de alrededor.',
    shots: [{ s: 2, angle: 'Abierto', act: 'Extiendes la tela blanca en el piso o la mesa, con tu casa normal detrás.' }, { s: 2, angle: 'Medio, con el teléfono en el trípode delante', act: 'Se ve la pantalla grabando y tú detrás usando {x}.' }, { s: 2, angle: 'Cenital', act: 'Resultado 1: {x} ordenado sobre la tela, con 2 o 3 etiquetas pequeñas.' }, { s: 2.5, angle: 'Tres tomas en el mismo cuadro', act: 'Resultado 2: producto, proceso y textura, una encima de otra.' }],
    text: 'El gancho pequeño arriba durante el proceso. Se quita cuando sale el resultado.', cut: 'Proceso rápido, resultado con más calma.', sound: 'Sonido de la tela y clic del teléfono al empezar a grabar.', keys: 'casa, teléfono, quedó', cta: '¿En qué rincón de tu casa grabarías?'
  },
  {
    id: 'objeto-letra', name: 'El producto es una letra', why: 'Una palabra corta queda fija y el objeto cambia en el mismo sitio. La gente se queda para ver cuál sigue.',
    from: '@adelove.ugc', url: 'https://www.instagram.com/reel/DhMi2xFOuk0/', type: 'producto', skills: ['dc-frontend-design', 'dc-motion-studio', 'dc-remotion'], title: 'inicio', face: false, ask: 'Productos (por ejemplo: mis perfumes)',
    hooks: ['Una palabra para {x}', '¿Con cuál te quedas?', 'Lo que hay ahora en mi mesa: {x}'],
    lines: ['Esto es lo que hay ahora en mi mesa.', '¿Con cuál te quedas?'],
    prep: 'Sábana blanca con arrugas suaves y luz de ventana. Marca con cinta el punto exacto. Teléfono fijo mirando hacia abajo.',
    shots: [{ s: 1.2, angle: 'Cenital, cámara fija', act: 'Tu mano pone el primer objeto en la marca y sale.' }, { s: 1, angle: 'Cenital, cámara fija', act: 'Segundo objeto, mismo punto.' }, { s: 1, angle: 'Cenital, cámara fija', act: 'Tercer objeto, mismo punto.' }, { s: 1.5, angle: 'Cenital, cámara fija', act: 'El último es tu favorito: lo dejas y la mano no vuelve.' }],
    text: 'Escribe AM R con espacio para la O: ahí va el objeto (en Montaje, con una Tarjeta). Fija todo el video, letra con remate y color vino.', cut: 'Corta cada vez que tu mano tapa el objeto. No muevas el teléfono entre tomas.', sound: 'Un toque suave cada vez que apoyas algo.', keys: 'mesa, cuál', cta: 'Dime cuál pondrías tú.'
  },
  {
    id: 'pregunta-yo', name: '«¿Qué quieres?» Yo', why: 'Una pregunta que todos conocen y una respuesta que cambia en tu mano. Sirve para cada temporada.',
    from: '@meha.ugc', url: 'https://www.instagram.com/reel/DgS8Agqpk1c/', type: 'producto', skills: ['dc-motion-studio', 'dc-theme-factory'], title: 'fijo', face: false, ask: 'Productos (por ejemplo: perfumes)',
    hooks: ['¿Qué quieres para Navidad? Yo:', '¿Cuántos {x} necesitas? Yo:', '«Solo voy a mirar». Yo:'],
    lines: ['¿Qué quieres para Navidad?', 'Yo:'],
    prep: 'Un fondo con luces o textura: árbol, planta, cortina. Limpia bien los productos.',
    shots: [{ s: 1.2, angle: 'Detalle, tu mano a la misma altura', act: 'Muestras el primero y lo giras un poquito para que brille.' }, { s: 1, angle: 'Igual', act: 'Segundo, en la misma posición.' }, { s: 1, angle: 'Igual', act: 'Tercero, en la misma posición.' }, { s: 1.5, angle: 'Un poco más cerca', act: 'Tu favorito, con un giro lento.' }],
    text: 'La pregunta y «Yo:» arriba, pequeñas y fijas todo el video.', cut: 'Un corte por producto, al ritmo de la música.', sound: 'Música de temporada, bajita.', keys: 'Yo', cta: '¿Cuál pondrías tú en la lista?'
  },
  {
    id: 'montaje-simple', name: 'Montaje sencillo, paso a paso', why: 'El título dice exactamente qué vas a ver y cada toma suma una pieza. Dan ganas de guardarlo.',
    from: '@krause.media', url: 'https://www.instagram.com/reel/DezbsBRyvlr/', type: 'detras', skills: ['dc-herk-edit-kit', 'dc-hyperframes', 'dc-frontend-design'], title: 'fijo', face: true, ask: 'Producto',
    hooks: ['Cómo armé estas fotos de {x} en mi mesa', 'Montaje sencillo para fotos de producto', 'Mesa, cartulina y una luz: así lo hice'],
    lines: ['Primero, una cartulina de color pegada a la pared.', 'Después pongo el producto y busco la luz.', 'Con algo blanco al lado suavizo la sombra.', 'Y así quedó la foto.'],
    prep: 'Mesa, cartulina de color, cinta, una luz o ventana y algo blanco para rebotar la luz.',
    shots: [{ s: 1.5, angle: 'Cerca, de frente', act: 'Tu mano coloca {x} sobre la cartulina.' }, { s: 2.5, angle: 'Abierto, de lado, trípode fijo', act: 'Se ve todo el montaje y tú acomodando las piezas.' }, { s: 2, angle: 'Medio', act: 'Ajustas la luz o la cartulina blanca.' }, { s: 2, angle: 'Foto final, pantalla completa', act: 'La foto terminada. Déjala quieta.' }],
    text: 'Título en etiqueta blanca arriba, fijo todo el video.', cut: 'Cada corte añade una pieza. Quita el tiempo en que no pasa nada.', sound: 'Sonidos reales: cinta, mesa, clic de la foto.', keys: 'cartulina, luz, foto', cta: 'Guárdalo para tu próxima foto.'
  },
  {
    id: 'guarda-esto', name: 'Resultado primero y pasos con nombre', why: 'Enseña el resultado en el primer segundo y después cada producto con su nombre.',
    from: '@winnypoohx', url: 'https://www.instagram.com/reel/DfXalDaM2YE/', type: 'producto', skills: ['dc-motion-studio', 'dc-theme-factory', 'dc-animate-edit'], title: 'inicio', face: true, ask: 'Rutina o producto',
    hooks: ['Guarda esto si quieres probar {x}', 'Mi rutina real con {x}', 'Así uso {x}, paso a paso'],
    lines: ['Esto es lo que hago con {x}.', 'Primero, este.', 'Después, este otro.', 'Esta es mi experiencia real.'],
    prep: 'Productos limpios y a mano, en el orden en que los usas. Tu piel y tu pelo como están.',
    shots: [{ s: 2, angle: 'Medio, de espaldas o de lado', act: 'El final primero: cómo se ve después. Con movimiento.' }, { s: 1.5, angle: 'Detalle', act: 'Producto 1 en tus manos, con la etiqueta al frente.' }, { s: 2, angle: 'Medio', act: 'Lo usas.' }, { s: 1.5, angle: 'Detalle', act: 'Producto 2, igual que el primero.' }, { s: 2, angle: 'Medio', act: 'Lo usas y vuelves al resultado del principio.' }],
    text: 'Gancho con estrellitas solo en la primera toma. Después, el nombre exacto de cada producto.', cut: 'Producto, uso, producto, uso. El final se conecta con el inicio.', sound: 'Agua, tapas, cepillo: sonido real.', keys: 'primero, después, real', cta: 'Guárdalo para tu próxima rutina.'
  },
  {
    id: 'efecto-celular', name: 'El efecto y cómo lo hice', why: 'Primero ves el truco funcionando; después, la pantalla del teléfono con cada paso.',
    from: '@laisstns', url: 'https://www.instagram.com/reel/DfFPqD2Rrdw/', type: 'tutorial', skills: ['dc-split-card', 'dc-motion-studio', 'dc-hyperframes'], title: 'inicio', face: false, ask: 'App o efecto',
    hooks: ['Este efecto lo hice en mi teléfono', 'Así hice esto con {x}', 'No sabía que {x} hacía esto'],
    lines: ['Así quedó.', 'Lo hice en mi teléfono, con {x}.', 'Primero grabas tu mano con una pared lisa detrás.', 'Después abres {x} y agregas el texto.', 'Le das forma, lo pones en su sitio y listo.'],
    prep: 'Teléfono en trípode vertical, pared lisa, un lápiz. Graba la pantalla aparte.',
    shots: [{ s: 2, angle: 'Medio', act: 'El efecto ya terminado, sin explicar nada.' }, { s: 2, angle: 'Abierto', act: 'Tú delante del trípode grabando tu mano con el lápiz.' }, { s: 10, angle: 'Pantalla del teléfono', act: 'Un paso por toma en {x}, tocando despacio.' }, { s: 2, angle: 'Medio', act: 'El efecto otra vez, completo.' }],
    text: 'Una o dos palabras a la vez, junto a donde tocas. La pantalla dentro de un teléfono con fondo de color.', cut: 'Acelera lo que no cambia y baja el ritmo en cada toque.', sound: 'Clic suave en cada toque.', keys: 'teléfono, texto, listo', cta: '¿Qué efecto quieres que pruebe?'
  },
  {
    id: 'lista-util', name: 'Lista útil mientras trabajas', why: 'El número promete algo concreto y el texto se escribe solo, como si lo teclearas.',
    from: '@nayanicole0', url: 'https://www.tiktok.com/t/ZPFHSgVRd/', type: 'lista', skills: ['dc-hyperframes', 'dc-herk-edit-kit', 'dc-glass-edit'], title: 'inicio', face: true, ask: 'Tema de la lista (por ejemplo: apps para editar)',
    hooks: ['3 {x} que estoy probando', '3 {x} que me hicieron la vida más fácil', 'Guarda estos 3 {x}'],
    lines: ['Estoy probando 3 {x}.', 'Primero, [NOMBRE 1].', 'Segundo, [NOMBRE 2].', 'Por último, [NOMBRE 3].', 'Todavía estoy aprendiendo, pero este me sorprendió.'],
    prep: 'Tú con la computadora, en tu mesa o en un café. Capturas de cada página o app.',
    shots: [{ s: 3, angle: 'Medio, de frente', act: 'Hablas o trabajas en la computadora. El gancho se escribe en pantalla.' }, { s: 4, angle: 'Medio, con la captura encima', act: 'Número 1: la página o app en una tarjeta arriba.' }, { s: 4, angle: 'Medio, con la captura encima', act: 'Número 2.' }, { s: 4, angle: 'Medio, con la captura encima', act: 'Número 3, el que más te sorprendió.' }],
    text: 'Gancho que se escribe letra por letra. Después, nombre de cada opción sobre su captura.', cut: 'Tú quedas fija y lo que cambia es la tarjeta.', sound: 'Teclado suave al inicio.', keys: '3, sorprendió', cta: 'Guárdalo para cuando te sientes a trabajar.'
  }
];

/** La fórmula de una pieza, por su título. */
export const formulaOf = (title?: string | null) => FORMULAS.find((f) => (title ?? '').startsWith(`${f.name}: `));
const put = (t: string, x: string) => t.replace(/\{x\}/g, x);
const num = (n: number) => String(n).replace('.', ',');

export type Draft = { title: string; hook: string; body: string; cta: string };
/** Guion completo por escenas y segundos, como lo pide «Mi cerebro». */
export function fromFormula(f: Formula, subject: string, hookIndex: number): Draft {
  const x = subject.trim();
  const fill = (t: string) => put(t, x);
  let at = 0;
  const shots = f.shots.map((s, i) => {
    const line = `${i + 1}. (${num(at)} a ${num(at + s.s)} s) ${s.angle}. ${fill(s.act)}`;
    at = Math.round((at + s.s) * 10) / 10;
    return line;
  });
  const hook = fill(f.hooks[hookIndex] ?? f.hooks[0]);
  // En las que el gancho ya es una pregunta y su respuesta, lo que se lee sale del gancho elegido.
  const lines = f.id === 'pregunta-yo' ? [hook.replace(/\s*Yo:$/, ''), 'Yo:'] : f.lines.map(fill);
  const body = ['GUION', ...lines, '', 'PREPARACIÓN', fill(f.prep), '', 'TOMAS', ...shots, '', 'EDICIÓN', `Unos ${num(at)} segundos.`, `Texto: ${fill(f.text)}`, `Cortes: ${fill(f.cut)}`, `Sonido: ${fill(f.sound)}`, `Palabras clave: ${f.keys}`, ...(SALE ? [] : [`Skills: ${f.skills.join(', ')}`])].join('\n');
  return { title: `${f.name}: ${x}`.slice(0, 120), hook, body, cta: `CTA: ${f.cta}` };
}
/** Crea el guion y su pieza (en Guion), para que salga en Grabar y en el Plan. Devuelve el id del guion. */
export async function saveFormula(f: Formula, d: Draft): Promise<string> {
  const { data: same } = await supabase.from('scripts').select('id').eq('title', d.title).limit(1);
  const title = same?.length ? `${d.title} (${new Date().toLocaleDateString('es', { day: 'numeric', month: 'short' })} ${new Date().toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' })})` : d.title;
  const { data, error } = await supabase.from('scripts').insert({ title, hook: d.hook, body: d.body, cta: d.cta, language: 'es' }).select('id').single();
  if (error || !data) throw new Error('No se pudo crear el guion.');
  const { error: e2 } = await supabase.from('studio_pieces').insert({ title, hook: d.hook, script: d.body, status: 'script', format: f.name });
  if (e2) throw new Error('El guion quedó en Guiones, pero no pude ponerlo en Grabar.');
  return (data as { id: string }).id;
}
