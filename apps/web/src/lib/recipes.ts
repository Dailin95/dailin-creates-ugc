import type { FxMode, Kind } from './motion';
import type { SubStyle } from './substyle';
import type { Look } from './design';

/**
 * Recetas por tipo de video: qué Skills de edición sigue cada una y qué aplica el Centro.
 * Las agentes leen lo mismo en shared/SKILLS-POR-TIPO.md. Si cambias algo aquí, cámbialo allá.
 */
export type VideoType = 'hablando' | 'tutorial' | 'lugar' | 'diario' | 'producto' | 'lista';

export type Recipe = {
  id: VideoType;
  label: string;
  hint: string;
  skills: string[];
  fx: FxMode;
  effect: SubStyle['effect'];
  /** Estilo de tus referencias que le va mejor; si no hay, se queda el tuyo. */
  look?: Look;
  /** Lo que el Centro hace con esta receta. */
  does: string[];
  /** Lo que piden las Skills y aún no hace el Centro. */
  soon?: string;
};

export const RECIPES: Recipe[] = [
  {
    id: 'hablando',
    label: 'Hablando a cámara',
    hint: 'Tú cuentas algo mirando a la cámara.',
    skills: ['dc-facecammaxxing', 'dc-herk-edit-kit', 'dc-glass-edit'],
    fx: 'auto',
    effect: 'destacar',
    does: ['Corta muletillas y tomas repetidas', 'Plano abierto y cerca, alternados, para que no se caiga la atención', 'Subtítulos con la palabra clave grande', 'Puedes poner el texto detrás de ti en «Estilo de subtítulos»'],
    soon: 'Paneles de cristal (Glass Edit)'
  },
  {
    id: 'tutorial',
    label: 'Tutorial de app o pantalla',
    hint: 'Enseñas una app, una herramienta o algo en tu pantalla.',
    skills: ['dc-split-card', 'dc-motion-studio', 'dc-hyperframes'],
    fx: 'auto',
    effect: 'marker',
    does: ['Se acerca a donde pasa la acción en la pantalla', 'Subtítulos con marcador en cada paso', 'Tú hablando entre pasos con cortes al sonido'],
    soon: 'Pantalla dividida: la app arriba y tú abajo (Split Card)'
  },
  {
    id: 'lugar',
    label: 'Lugar o paseo',
    hint: 'Tomas sin voz de un sitio: calles, murales, un viaje.',
    skills: ['dc-frontend-design', 'dc-theme-factory', 'dc-animate-edit'],
    fx: 'auto',
    effect: 'fade',
    look: 'editorial',
    does: ['Cada toma en su mejor parte, unos 3 segundos', 'Zoom lento y un destello corto al cambiar de toma', 'Tu guion como texto en pantalla, que aparece suave', 'Titular editorial al inicio']
  },
  {
    id: 'diario',
    label: 'Diario o vlog',
    hint: 'Tu día, tu proceso, algo personal y cercano.',
    skills: ['dc-split-journal', 'dc-animation-styles', 'dc-herk-edit-kit'],
    fx: 'suave',
    effect: 'type',
    look: 'scrapbook',
    does: ['Movimiento suave, sin saltos', 'Texto que aparece palabra a palabra, como si escribieras', 'Estilo Libreta: notas y letra a mano'],
    soon: 'Collage con fotos y papel por escena (Split Journal)'
  },
  {
    id: 'producto',
    label: 'Producto o anuncio',
    hint: 'Muestras un producto o una app para una marca.',
    skills: ['dc-motion-studio', 'dc-theme-factory', 'dc-remotion'],
    fx: 'auto',
    effect: 'pop',
    look: 'pop',
    does: ['Tomas cortas con acercamiento al producto', 'Subtítulos que entran con rebote', 'Estilo Rosa pop con etiquetas y estrellitas'],
    soon: 'Gráficos animados del producto (Motion Studio)'
  },
  {
    id: 'lista',
    label: 'Lista o datos',
    hint: '«3 errores», «5 apps», pasos o números.',
    skills: ['dc-hyperframes', 'dc-herk-edit-kit', 'dc-remotion'],
    fx: 'auto',
    effect: 'destacar',
    does: ['Un corte por punto de la lista', 'Los números salen grandes con marcador', 'Plano abierto y cerca, alternados'],
    soon: 'Tarjetas de datos animadas (HyperFrames)'
  }
];

export const recipeOf = (id: VideoType) => RECIPES.find((r) => r.id === id) ?? RECIPES[0];

/** Para cada Skill, las recetas que la usan. */
export const recipesForSkill = (slug: string) => RECIPES.filter((r) => r.skills.includes(slug));

const LIST = /\b(\d+|tres|cuatro|cinco|seis|siete|diez)\s+(errores|cosas|apps|aplicaciones|pasos|tips|consejos|razones|formas|herramientas|ideas)\b/i;
const DIARY = /\b(mi d[ií]a|vlog|rutina|diario|conmigo|un d[ií]a)\b/i;
const PRODUCT = /\b(producto|marca|anuncio|review|reseña|unboxing)\b/i;

/**
 * Tipo de video según lo que hay en el proyecto y el título o guion de su pieza.
 * Manda la forma de las tomas (pantalla, sin voz, hablando); el texto solo afina.
 */
export function detectType(kinds: Kind[], clipTypes: (string | null | undefined)[], text: string): VideoType {
  const n = Math.max(1, kinds.length);
  const screen = kinds.filter((k) => k === 'screen').length;
  const broll = kinds.filter((k) => k === 'broll').length;
  if (clipTypes.some((c) => c === 'producto') || PRODUCT.test(text)) return 'producto';
  if (screen > 0) return 'tutorial';
  if (LIST.test(text)) return 'lista';
  if (DIARY.test(text)) return 'diario';
  if (broll / n >= 0.6) return 'lugar';
  return 'hablando';
}
