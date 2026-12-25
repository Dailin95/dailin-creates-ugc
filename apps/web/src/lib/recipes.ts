import type { FxMode, Kind } from './motion';
import type { SubStyle } from './substyle';
import type { Look } from './design';
import type { Layout } from './layouts';
import type { Texture, Transition } from './vmotion';

/**
 * Recetas por tipo de video: qué Skills de edición sigue cada una y qué aplica el Centro.
 * Las agentes leen lo mismo en shared/SKILLS-POR-TIPO.md. Si cambias algo aquí, cámbialo allá.
 */
export type VideoType = 'hablando' | 'tutorial' | 'lugar' | 'diario' | 'producto' | 'lista' | 'detras';

export type Recipe = {
  id: VideoType;
  label: string;
  hint: string;
  skills: string[];
  fx: FxMode;
  effect: SubStyle['effect'];
  /** Diseño del cuadro que pide su Skill principal. */
  layout: Layout;
  /** Movimiento de la Biblioteca de Motion. */
  transition: Transition;
  texture: Texture;
  /** Estilo de tus referencias que le va mejor; si no hay, se queda el tuyo. */
  look?: Look;
  /** Ajustes de los subtítulos propios de esta receta. */
  caption?: Partial<SubStyle>;
  /** El titular se queda pequeño arriba todo el video, como en sus referencias. */
  hold?: boolean;
  /** Lo que el Centro hace con esta receta. */
  does: string[];
  /** Lo que piden las Skills y aún no hace el Centro. */
  soon?: string;
};

/** Títulos de «Demo en pantalla»: arriba del iPhone, azul marino con sombra amarillo mantequilla. */
const DEMO_CAPTION: Partial<SubStyle> = { font: 'poppins', size: 5.4, x: 50, y: 18, color: '#1B1F4B', hl: '#FBE08A', bgMode: 'none', bgOp: 0, outline: false, shadow: true, upper: false };

export const RECIPES: Recipe[] = [
  {
    id: 'hablando',
    label: 'Hablando a cámara',
    hint: 'Tú cuentas algo mirando a la cámara.',
    skills: ['dc-facecammaxxing', 'dc-herk-edit-kit', 'dc-glass-edit'],
    fx: 'auto',
    effect: 'cine',
    look: 'cursiva',
    caption: { y: 68, size: 5.2 },
    layout: 'full',
    transition: 'none',
    texture: 'none',
    does: ['Corta muletillas y tomas repetidas', 'Acercamiento lento y casi invisible, sin saltos entre tomas', 'Subtítulos «Cine» debajo de tu cara: palabras chicas y la importante gigante en cursiva, cada una enfocándose cuando la dices', 'Paneles de cristal en «Diseño del cuadro» (Glass Edit)', 'O texto detrás de ti en «Estilo de subtítulos» (Facecammaxxing)']
  },
  {
    id: 'tutorial',
    label: 'Tutorial de app o pantalla',
    hint: 'Enseñas una app, una herramienta o algo en tu pantalla.',
    skills: ['dc-demo-pantalla', 'dc-plan-y-sonido', 'dc-herk-edit-kit'],
    fx: 'auto',
    effect: 'demo',
    layout: 'demo',
    transition: 'none',
    texture: 'none',
    caption: DEMO_CAPTION,
    does: ['Tú en cámara para el gancho; después tu toma se desenfoca y el iPhone sube con tu grabación', 'Un título por paso: palabras chicas en cursiva y la importante enorme, en vez de subtítulos', 'La grabación entra en su orden, sin las esperas largas', 'Zoom al botón que marques en «Toma por toma» › «Acercar a un botón»', 'La pantalla dividida de antes sigue en «Diseño del cuadro»']
  },
  {
    id: 'lugar',
    label: 'Lugar o paseo',
    hint: 'Tomas sin voz de un sitio: calles, murales, un viaje.',
    skills: ['dc-frontend-design', 'dc-theme-factory', 'dc-animate-edit'],
    fx: 'auto',
    effect: 'rise',
    layout: 'full',
    transition: 'none',
    texture: 'none',
    caption: { bgMode: 'none', bgOp: 0, shadow: true, size: 6.4, y: 70, color: '#FFFFFF' },
    look: 'cursiva',
    does: ['Abre tu toma más llamativa y las parecidas no van seguidas', 'Corte limpio con ritmo variado; solo el cierre entra con fundido', 'Cada frase completa en pantalla, aunque cambie la imagen debajo', 'Luz y color corregidos en cada toma', 'Titular editorial al inicio y cierre sin texto encima']
  },
  {
    id: 'diario',
    label: 'Diario o vlog',
    hint: 'Tu día, tu proceso, algo personal y cercano.',
    skills: ['dc-split-journal', 'dc-animation-styles', 'dc-herk-edit-kit'],
    fx: 'suave',
    effect: 'type',
    layout: 'journal',
    transition: 'curtain',
    texture: 'grain',
    look: 'scrapbook',
    does: ['Movimiento suave, cortina entre tomas y grano de película', 'Texto que aparece palabra a palabra, como si escribieras', 'Diario: el video dentro de una polaroid grande sobre la libreta, la foto de la mejor toma de cada escena al lado y tus stickers (Split Journal)']
  },
  {
    id: 'producto',
    label: 'Producto o anuncio',
    hint: 'Muestras un producto o una app para una marca.',
    skills: ['dc-motion-studio', 'dc-theme-factory', 'dc-remotion'],
    fx: 'auto',
    effect: 'rise',
    layout: 'product',
    transition: 'none',
    texture: 'bokeh',
    look: 'cursiva',
    does: ['Tomas cortas con acercamiento lento al producto', 'Abre tu toma más llamativa, corte limpio, subtítulos que suben palabra por palabra y luces desenfocadas', 'El producto en una tarjeta animada sobre fondo en movimiento, con la palabra clave en etiqueta (Motion Studio)']
  },
  {
    id: 'lista',
    label: 'Lista o datos',
    hint: '«3 errores», «5 apps», pasos o números.',
    skills: ['dc-hyperframes', 'dc-herk-edit-kit', 'dc-remotion'],
    fx: 'auto',
    effect: 'destacar',
    layout: 'data',
    transition: 'blinds',
    texture: 'none',
    does: ['Un corte por punto de la lista, con persianas entre puntos', 'Los números salen grandes con marcador', 'Tarjeta de datos: número del paso, «de 3» y barra de avance (HyperFrames)']
  },
  {
    id: 'detras',
    label: 'Detrás de cámaras',
    hint: 'Enseñas cómo grabas algo y después cómo quedó.',
    skills: ['dc-herk-edit-kit', 'dc-frontend-design', 'dc-theme-factory'],
    fx: 'suave',
    effect: 'rise',
    layout: 'full',
    transition: 'none',
    texture: 'none',
    hold: true,
    does: ['El gancho se queda pequeño arriba todo el video', 'Corte directo del proceso al resultado, sin transición', 'Pantalla completa y movimiento muy suave, para que se vea tu espacio real']
  }
];

export const recipeOf = (id: VideoType) => RECIPES.find((r) => r.id === id) ?? RECIPES[0];

/** Para cada Skill, las recetas que la usan. */
export const recipesForSkill = (slug: string) => RECIPES.filter((r) => r.skills.includes(slug));

const LIST = /\b(\d+|tres|cuatro|cinco|seis|siete|diez)\s+(errores|cosas|apps|aplicaciones|pasos|tips|consejos|razones|formas|herramientas|ideas)\b/i;
const DIARY = /\b(mi d[ií]a|vlog|rutina|diario|conmigo|un d[ií]a)\b/i;
const BEHIND = /\b(detr[aá]s de (la )?c[aá]maras?|lo que hago|lo que ves|prueba de que no necesitas|montaje sencillo|as[ií] lo grab[eé]|behind the scenes)\b/i;
const PRODUCT = /\b(producto|marca|anuncio|review|reseña|unboxing)\b/i;

/**
 * Tipo de video según lo que hay en el proyecto y el título o guion de su pieza.
 * Manda la forma de las tomas (pantalla, sin voz, hablando); el texto solo afina.
 */
export function detectType(kinds: Kind[], clipTypes: (string | null | undefined)[], text: string): VideoType {
  const n = Math.max(1, kinds.length);
  const screen = kinds.filter((k) => k === 'screen').length;
  const broll = kinds.filter((k) => k === 'broll').length;
  if (BEHIND.test(text) && screen === 0) return 'detras';
  if (clipTypes.some((c) => c === 'producto') || PRODUCT.test(text)) return 'producto';
  if (screen > 0) return 'tutorial';
  if (LIST.test(text)) return 'lista';
  if (DIARY.test(text)) return 'diario';
  if (broll / n >= 0.6) return 'lugar';
  return 'hablando';
}
