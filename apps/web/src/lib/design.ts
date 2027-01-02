import { SALE } from './edicion';
import { me } from './yo';
// Motor de diseño compartido por Portadas/Carruseles y «1 video → 6 piezas».
import { TAG_ARROW, onColor, type Tag, type TagShape } from './site';
import { CUSTOM_FONTS, fontOf, registerCustomFont } from './substyle';
import { uid } from './mediastore';
import { fetchFile } from './cloudfiles';
import { isTexture, texture } from './textures';
import type { Texture } from './topics';
import { isNight } from './nicho';
import { firstChars, inLen, poseAt, seedOf, styleFx, type Fx, type FxStyle } from './fx';

export type TextRole = 'title' | 'body' | 'small' | 'number' | 'handle' | 'label' | 'deco';
/** `z`: orden en todo el carrusel (los elementos pueden cruzar de una diapositiva a otra). */
type Common = { id: string; z?: number; lock?: boolean; fx?: Fx };
export type TextL = Common & {
  type: 'text';
  text: string;
  font: string;
  size: number; // % del ancho
  color: string;
  x: number; // % del ancho (centro)
  y: number; // % del alto (centro)
  rot: number;
  upper: boolean;
  outline: boolean;
  shadow: boolean;
  bg: 'none' | 'pill' | 'box' | 'card' | /** Cada letra en su papelito de color. */ 'cut' | /** Mini tag: flechita, pastilla o cajita. */ 'tag';
  tag?: TagShape;
  bgColor: string;
  behind: boolean;
  role?: TextRole;
  align?: 'center' | 'left' | 'right';
  wrap?: number; // ancho máximo del texto, % del ancho
  lh?: number; // espacio entre líneas
  opacity?: number;
  outColor?: string;
};
/** `cover`: llena el cuadro y recorta. `whole`: foto completa. `auto`: elige según cuánto se perdería. */
export type Fit = 'cover' | 'whole' | 'auto';
export type Frame = 'round' | 'circle' | 'square' | 'tall' | 'arch' | 'wide' | 'torn' | /** Dentro de una pantalla de iPhone. */ 'phone';
/** Ajustes de la foto, de -100 a 100. */
export type Adj = { light: number; contrast: number; color: number; warm: number };
export type ShapeKind = 'rect' | 'circle' | 'line' | 'arrow' | 'underline' | 'scribble' | 'star' | 'sparkle' | 'heart' | 'tape' | 'bubble' | 'burst' | 'wave' | 'check' | 'awning' | /** Papel roto liso y a cuadros. */ 'roto' | 'cuadro' | 'curl' | 'rayos' | 'confeti' | /** Rayos de sol que llenan el cuadro. */ 'sol';
/** Paneles para escribir encima de una foto. */
export type PanelLook = 'cristal' | 'humo' | 'claro' | 'nota' | 'libreta' | 'ventana' | 'marco';
/** `tint`: qué tan lleno está de color (0 a 100). `soft`: cuánto se desenfoca lo de atrás. `round`: esquinas. `edge`: borde fino. */
type Panel = { panel?: PanelLook; tint?: number; soft?: number; round?: number; edge?: boolean };
/** `r`: alto dividido por ancho. `stroke`: grosor del borde en % del ancho; 0 es relleno. */
export type ShapeL = Common & { type: 'shape'; kind: ShapeKind; color: string; x: number; y: number; w: number; r: number; rot: number; opacity: number; stroke: number; shadow?: boolean; /** Línea punteada. */ dash?: boolean } & Panel;
export type ImgL = Common & { type: 'img'; fileId: string; origId: string; x: number; y: number; w: number; rot: number; opacity: number; flip: boolean; cut: boolean; frame?: 'none' | 'polaroid'; fit?: Fit; shape?: Frame; cx?: number; cy?: number; cz?: number; shadow?: boolean; border?: number; borderColor?: string; adj?: Adj; /** iPhone: `border` es el grosor del marco y `borderColor` su color. `screen`: color de la pantalla. `whole`: captura completa, sin recortar. */ screen?: string; whole?: boolean; noIsland?: boolean; /** Esquinas rectas: fotos pegadas una con otra. */ flat?: boolean };
export type Layer = TextL | ImgL | ShapeL;
export const isSticker = (id: string) => id.startsWith('stk:');
/** Papel o textura de tu colección: es fondo, no una foto tuya. Las casas sí son fotos. */
export const isPaper = (bg: Bg) => bg.kind === 'img' && bg.fileId.startsWith('fdo:') && !bg.fileId.startsWith('fdo:casa-');
export type Bg = { kind: 'color' | 'grad' | 'img'; color: string; color2: string; fileId: string; zoom: number; ox: number; oy: number; fit?: 'cover' | 'whole' | 'blur'; /** Oscurece la foto (0 a 80) para que la letra se lea. */ dim?: number; /** Color que sube desde abajo y se funde con la foto. */ fade?: string; /** Lámina ya compuesta: sobre su foto no se pone ningún sticker. */ calm?: boolean; /** «Limpio»: sin stickers ni dibujos de fondo; solo tu estrella. */ clean?: boolean; /** Luz, contraste y color de la foto de fondo. */ adj?: Adj; /** En video, la foto se acerca o se aleja despacio. */ move?: 'in' | 'out'; dir?: 'v' | 'h'; pattern?: 'grid' | 'dots' | 'lines' | /** Papel arrugado. */ 'paper' | /** Mesa de trabajo, color difuminado y burbujas. */ 'tapete' | 'aurora' | 'burbujas' | /** Dibujo de un tema. */ Exclude<Texture, 'cuadros'> };
/** `script`: lo que dices o explicas en esa diapositiva (guion del carrusel). */
export type Slide = { id: string; bg: Bg; layers: Layer[]; script?: string; /** Cuánto dura como video. */ secs?: number };
export type SizeKey = '916' | '45' | '11';
/** `from`: paquete de video al que pertenece; lo que cambies en el editor vuelve ahí. */
export type Doc = { size: SizeKey; slides: Slide[]; cur: number; script?: string; /** Lo cambiaste tú: no se vuelve a armar sin preguntar. */ touched?: boolean; /** Versión elegida de una lista: se puede cambiar por otra sin preguntar. */ ver?: Look; from?: { pack: string; part: 'reel' | 'post' | 'carousel' | 'stories' | 'clips' } };
export type DesignMode = 'cover' | 'carousel';

export const SIZES: Record<SizeKey, { w: number; h: number; label: string }> = {
  '916': { w: 1080, h: 1920, label: 'Reel / TikTok 9:16' },
  '45': { w: 1080, h: 1350, label: 'Instagram 4:5' },
  '11': { w: 1080, h: 1080, label: 'Cuadrado 1:1' }
};

// ---------- Mi estilo ----------
export type Look = 'mia' | 'pop' | 'editorial' | 'scrapbook' | 'butter' | 'truck' | 'recortes' | 'marcador' | 'degradado' | 'guia' | 'pantalla' | 'cursiva' | 'limpio' | 'feed';
/** El estilo de siempre: «Feed concept» en el Centro de Dailin (1 ene 2027); la edición que se vende sigue en «Limpio». */
export const HOUSE: Look = SALE ? 'limpio' : 'feed';
export type Brand = {
  look: Look;
  script: string; // letra de acentos a mano
  star: string; // color de estrellitas
  titleFont: string;
  bodyFont: string;
  bg: string;
  bg2: string;
  ink: string;
  accent: string;
  upper: boolean;
  textBg: 'none' | 'pill' | 'box';
  handle: string;
};
export const DEFAULT_BRAND: Brand = {
  look: 'mia',
  script: 'caveat',
  star: '#FFD84D',
  titleFont: 'fraunces',
  bodyFont: 'dmsans',
  bg: '#FAF3E3',
  bg2: '#F4B6D2',
  ink: '#121A3E',
  accent: '#E0247A',
  upper: false,
  textBg: 'none',
  handle: me().handle
};
/** Estilos sacados de tus referencias de Pinterest. Elegir uno rellena letras y colores; luego puedes ajustarlos. */
export const LOOKS: Record<Look, { label: string; note: string; brand: Omit<Brand, 'handle' | 'look'> }> = {
  feed: { label: 'Feed concept', note: 'Tu marca, limpia: el producto llena la foto y un título pequeño va debajo', brand: { script: 'feed', star: '#FFD84D', titleFont: 'feed', bodyFont: 'intertexto', bg: '#F1E7D8', bg2: '#A9C8EA', ink: '#13285A', accent: '#3A66A8', upper: true, textBg: 'none' } },
  limpio: { label: 'Limpio', note: 'Un papel de color por nicho, un producto y un título. Rosa pelo, cielo skincare, blanco perfumes, noche tech', brand: { script: 'dmserif', star: '#FFD84D', titleFont: 'dmserifr', bodyFont: 'intertexto', bg: '#FBF8F4', bg2: '#BFDCFA', ink: '#121A3E', accent: '#FF7DB4', upper: false, textBg: 'none' } },
  cursiva: { label: 'Tú y la cursiva', note: 'Tú de fondo, letra limpia y la palabra clave gigante en cursiva', brand: { script: 'instrument', star: '#FFD84D', titleFont: 'intertight', bodyFont: 'intertight', bg: '#FFF7EE', bg2: '#FFC7DD', ink: '#121A3E', accent: '#D81E6B', upper: false, textBg: 'none' } },
  pantalla: { label: 'Pantalla de iPhone', note: 'Tu captura o tu foto dentro de un iPhone, como en tu portafolio', brand: { script: 'instrument', star: '#FFD84D', titleFont: 'barlow', bodyFont: 'dmsans', bg: '#A9CBEF', bg2: '#FFC7DD', ink: '#121A3E', accent: '#D81E6B', upper: true, textBg: 'none' } },
  marcador: { label: 'Marcador', note: 'Mesa de trabajo, hoja blanca y resaltador amarillo', brand: { script: 'caveat', star: '#FFE66B', titleFont: 'intertight', bodyFont: 'dmsans', bg: '#3B73BD', bg2: '#FFC9E0', ink: '#14110E', accent: '#E0247A', upper: false, textBg: 'none' } },
  degradado: { label: 'Degradado', note: 'Color difuminado, palabra grande en cursiva y ventana', brand: { script: 'caveat', star: '#FFD84D', titleFont: 'dmserif', bodyFont: 'poppins', bg: '#FFF6EC', bg2: '#FFB9DA', ink: '#2A1420', accent: '#E0247A', upper: false, textBg: 'none' } },
  guia: { label: 'Guía', note: 'Burbujas, título gordito y tarjetas para datos y consejos', brand: { script: 'dynapuff', star: '#FFFFFF', titleFont: 'dynapuff', bodyFont: 'dmsans', bg: '#FFD9E8', bg2: '#FF9CC4', ink: '#7A1744', accent: '#E0247A', upper: false, textBg: 'none' } },
  mia: { label: 'Mi marca', note: 'Crema, tu rosa, azul noche y tu estrella', brand: { script: 'caveat', star: '#FFD84D', titleFont: 'fraunces', bodyFont: 'dmsans', bg: '#FAF3E3', bg2: '#F4B6D2', ink: '#121A3E', accent: '#E0247A', upper: false, textBg: 'none' } },
  pop: { label: 'Rosa pop', note: 'Foto, letra gruesa, etiquetas rosas y estrellitas', brand: { script: 'caveat', star: '#FFD84D', titleFont: 'montserrat', bodyFont: 'poppins', bg: '#EFEAE4', bg2: '#F7D6E4', ink: '#1A1A1A', accent: '#E0247A', upper: false, textBg: 'none' } },
  editorial: { label: 'Editorial burdeos', note: 'Burdeos, azul cielo y letra a mano', brand: { script: 'dancing', star: '#E9C46A', titleFont: 'poppins', bodyFont: 'dmsans', bg: '#F6EFE2', bg2: '#CFE0F2', ink: '#6B1E2A', accent: '#6B1E2A', upper: false, textBg: 'none' } },
  scrapbook: { label: 'Libreta', note: 'Notas de papel, letra a mano y pegatinas', brand: { script: 'caveat', star: '#F2B705', titleFont: 'poppins', bodyFont: 'caveat', bg: '#FFF8E7', bg2: '#FFE27A', ink: '#1A1A1A', accent: '#F2B705', upper: false, textBg: 'none' } },
  butter: { label: 'Mantequilla y azul', note: 'Amarillo suave, azul marino y polaroids', brand: { script: 'caveat', star: '#F2C94C', titleFont: 'playfair', bodyFont: 'montserrat', bg: '#F8EDB5', bg2: '#FFF7D6', ink: '#1F3A6B', accent: '#2F5AA8', upper: false, textBg: 'none' } },
  truck: { label: 'Food truck', note: 'Letra gigante, cursiva fina, papel roto y cuadritos (tus posts de Red Mile)', brand: { script: 'caveat', star: '#C4161C', titleFont: 'barlow', bodyFont: 'dmsans', bg: '#FDF0E0', bg2: '#F3D9A5', ink: '#041B2A', accent: '#C4161C', upper: true, textBg: 'none' } },
  recortes: { label: 'Recortes', note: 'Collage: papel arrugado, letra gordita, letras recortadas y stickers con borde blanco', brand: { script: 'patrick', star: '#FFD84D', titleFont: 'dynapuff', bodyFont: 'patrick', bg: '#E8E3DB', bg2: '#F4C3D5', ink: '#17131C', accent: '#E0247A', upper: false, textBg: 'none' } }
};
// Es la marca de Dailin: no va en la edición que se vende.
if (SALE) delete (LOOKS as Partial<typeof LOOKS>).feed;
export const withLook = (b: Brand, look: Look): Brand => ({ ...b, ...LOOKS[look].brand, look });
const BRAND_KEY = 'dc_brand_v1';
/** Desde aquí manda el estilo de siempre (`HOUSE`). Lo que elija después de esta fecha manda. */
export const STYLE_AT = Date.parse(SALE ? '2026-12-28T13:30:00Z' : '2027-01-02T13:00:00Z');
export function loadBrand(): Brand {
  const b = savedBrand();
  return b.look === HOUSE || brandStamp() > STYLE_AT ? b : withLook(b, HOUSE);
}
function savedBrand(): Brand {
  try {
    const raw = localStorage.getItem(BRAND_KEY);
    if (raw) {
      const b = { ...DEFAULT_BRAND, ...(JSON.parse(raw) as Partial<Brand>) };
      // «Mi marca» sin tocar estrena sus colores de ahora; si los cambiaste a mano se quedan.
      return b.look === 'mia' && b.accent === '#FF3E8A' && b.ink === '#14110E' ? { ...b, ...LOOKS.mia.brand } : b;
    }
  } catch {
    /* sin almacenamiento */
  }
  return { ...DEFAULT_BRAND };
}
const BRAND_AT = 'dc_brand_at';
/** Cuándo cambiaste Mi estilo aquí. 0: nunca. 1: antes de que se guardara la fecha. */
export function brandStamp(): number {
  try {
    return Number(localStorage.getItem(BRAND_AT)) || (localStorage.getItem(BRAND_KEY) ? 1 : 0);
  } catch {
    return 0;
  }
}
export function keepBrand(b: Brand, at: number) {
  try {
    localStorage.setItem(BRAND_KEY, JSON.stringify(b));
    localStorage.setItem(BRAND_AT, String(at));
  } catch {
    /* ignorar */
  }
}
export function saveBrand(b: Brand) {
  keepBrand(b, Date.now());
  window.dispatchEvent(new Event('dc:mio'));
}
export const swatchesFor = (b: Brand) => [...new Set([b.bg, b.bg2, b.accent, b.ink, '#FFFFFF', '#FFFDF7', '#F6D66B', '#B7C77A'])];

export const newBg = (b: Brand = loadBrand()): Bg => ({ kind: 'color', color: b.bg, color2: b.bg2, fileId: '', zoom: 1, ox: 0, oy: 0 });
export const photoBg = (fileId: string, b: Brand = loadBrand()): Bg => ({ ...newBg(b), kind: 'img', fileId });
export const newSlide = (b: Brand = loadBrand()): Slide => ({ id: uid(), bg: newBg(b), layers: [] });

/** Un texto con el estilo de la marca según su papel. `onPhoto`: va sobre una foto. */
export function brandText(b: Brand, role: TextRole, text: string, at: Partial<TextL> = {}, onPhoto = false): TextL {
  const base: TextL = {
    id: uid(), type: 'text', text, font: b.bodyFont, size: 5, color: b.ink, x: 50, y: 50, rot: 0,
    upper: false, outline: false, shadow: false, bg: 'none', bgColor: b.accent, behind: false, role
  };
  const r = styleFor(b, role, onPhoto);
  return { ...base, ...r, ...at };
}
function styleFor(b: Brand, role: TextRole, onPhoto: boolean): Partial<TextL> {
  const lk = b.look ?? 'mia';
  const light = onPhoto ? '#FFFFFF' : b.ink;
  if (lk === 'truck') {
    if (role === 'title') return { font: b.titleFont, size: 15, color: light, upper: true, bg: 'none', shadow: onPhoto, align: 'left', lh: 0.95 };
    if (role === 'label') return { font: 'instrument', size: 9, color: onPhoto ? '#FF8A78' : b.accent, upper: false, bg: 'none', shadow: onPhoto, lh: 0.98 };
    if (role === 'number') return { font: 'instrument', size: 24, color: b.accent, upper: false, bg: 'none' };
    if (role === 'deco') return { font: b.script, size: 5, color: light, bg: 'none', upper: false, shadow: onPhoto };
  }
  if (lk === 'recortes') {
    if (role === 'title') return { font: b.titleFont, size: 10, color: onPhoto ? '#FFFAF0' : b.ink, upper: false, bg: 'none', shadow: onPhoto, lh: 1.04 };
    if (role === 'label') return { font: b.script, size: 5.4, color: light, upper: false, bg: 'none', shadow: onPhoto };
    if (role === 'number') return { font: b.titleFont, size: 13, color: b.ink, upper: false, bg: 'cut' };
    if (role === 'body') return onPhoto ? { font: b.bodyFont, size: 5.8, color: b.ink, bg: 'box', bgColor: '#FFFFFF' } : { font: b.bodyFont, size: 5.8, color: b.ink, bg: 'none' };
    if (role === 'handle') return { font: b.bodyFont, size: 3.9, color: light, upper: false, bg: 'none', shadow: onPhoto };
  }
  if (lk === 'marcador') {
    if (role === 'title') return onPhoto ? { font: b.titleFont, size: 10, color: b.ink, upper: false, bg: 'box', bgColor: '#FFE66B', shadow: false, lh: 1.02 } : { font: b.titleFont, size: 10, color: b.ink, upper: false, bg: 'none', shadow: false, lh: 1.02 };
    if (role === 'label') return { font: b.titleFont, size: 5.2, color: b.accent, upper: false, bg: 'box', bgColor: b.bg2, shadow: false };
    if (role === 'handle') return { font: b.bodyFont, size: 3, color: light, upper: false, bg: 'none', shadow: onPhoto };
  }
  if (lk === 'degradado') {
    if (role === 'title') return { font: b.titleFont, size: 14, color: onPhoto ? '#FFFFFF' : b.accent, upper: false, bg: 'none', shadow: onPhoto, lh: 0.98 };
    if (role === 'label') return { font: b.script, size: 7, color: onPhoto ? '#FFFFFF' : b.accent, upper: false, bg: 'none', shadow: onPhoto };
    if (role === 'body' && !onPhoto) return { font: 'dmsans', size: 5.4, color: b.ink, bg: 'none' };
    if (role === 'handle') return { font: 'dmsans', size: 3, color: light, upper: false, bg: 'none', shadow: onPhoto };
  }
  if (lk === 'guia') {
    if (role === 'title') return { font: b.titleFont, size: 12, color: '#FFFFFF', upper: false, bg: 'none', shadow: false, outline: true, outColor: b.accent, lh: 1.04 };
    if (role === 'label') return { font: b.titleFont, size: 5, color: '#FFFFFF', upper: false, bg: 'pill', bgColor: b.accent, shadow: false };
  }
  if (lk === 'feed') {
    // Azul marino sobre crema, beige o cielo; blanca solo encima de una foto.
    if (role === 'title' || role === 'label' || role === 'number') return { font: b.titleFont, size: role === 'number' ? 22 : 13, color: light, upper: role === 'title', bg: 'none', shadow: onPhoto, lh: 1 };
    if (role === 'body') return { font: b.bodyFont, size: 5, color: light, upper: false, bg: 'none', shadow: onPhoto, lh: 1.32 };
    if (role === 'small' || role === 'handle') return { font: 'intertexto', size: role === 'small' ? 3.6 : 3, color: light, upper: false, bg: 'none', shadow: onPhoto };
  }
  if (lk === 'limpio') {
    // Sobre el papel azul noche la letra va blanca; en los demás, azul noche.
    const ink = onPhoto || isNight(b) ? '#FFFFFF' : b.ink;
    if (role === 'title' || role === 'label' || role === 'number') return { font: role === 'label' ? b.script : b.titleFont, size: role === 'number' ? 24 : 13, color: ink, upper: false, bg: 'none', shadow: onPhoto, lh: 0.98 };
    if (role === 'body') return { font: b.bodyFont, size: 5, color: ink, upper: false, bg: 'none', shadow: onPhoto, lh: 1.32 };
    if (role === 'small') return { font: 'intertight', size: 3.4, color: ink, upper: false, bg: 'none', shadow: onPhoto };
    if (role === 'handle') return { font: 'intertight', size: 3, color: ink, upper: false, bg: 'none', shadow: onPhoto };
  }
  if (lk === 'cursiva') {
    if (role === 'title') return { font: b.titleFont, size: 8, color: light, upper: false, bg: 'none', shadow: onPhoto, lh: 1.04 };
    if (role === 'label' || role === 'number') return { font: b.script, size: role === 'label' ? 16 : 20, color: onPhoto ? '#FFD3E4' : b.accent, upper: false, bg: 'none', shadow: onPhoto, lh: 0.9 };
    if (role === 'body') return { font: b.bodyFont, size: 5.4, color: light, bg: 'none', shadow: onPhoto, lh: 1.28 };
    if (role === 'handle') return { font: b.bodyFont, size: 3, color: light, upper: false, bg: 'none', shadow: onPhoto };
  }
  if (lk === 'pantalla') {
    if (role === 'title') return { font: b.titleFont, size: 14, color: light, upper: true, bg: 'none', shadow: onPhoto, lh: 0.94 };
    if (role === 'label') return { font: b.script, size: 7, color: onPhoto ? '#FFFFFF' : b.accent, upper: false, bg: 'none', shadow: onPhoto, lh: 1 };
    if (role === 'handle') return { font: b.bodyFont, size: 3, color: light, upper: false, bg: 'none', shadow: onPhoto };
  }
  if (role === 'deco') return { font: 'dmsans', size: 6, color: b.star, bg: 'none', upper: false, shadow: false };
  if (role === 'label') {
    if (lk === 'pop' || lk === 'mia') return { font: b.bodyFont, size: 3.8, color: '#FFFFFF', upper: false, bg: 'box', bgColor: b.accent, shadow: false };
    if (lk === 'scrapbook') return { font: b.script, size: 5.5, color: b.ink, upper: false, bg: 'box', bgColor: b.bg2, shadow: false };
    return { font: b.script, size: 5.5, color: onPhoto ? '#FFFFFF' : b.accent, upper: false, bg: 'none', shadow: onPhoto };
  }
  if (role === 'title') {
    if (lk === 'pop') return { font: b.titleFont, size: 12, color: light, upper: false, bg: 'none', shadow: onPhoto, align: 'left' };
    if (lk === 'editorial') return { font: b.titleFont, size: 10.5, color: light, upper: false, bg: 'none', shadow: onPhoto };
    if (lk === 'scrapbook') return { font: b.titleFont, size: 10, color: light, upper: false, bg: 'none', shadow: onPhoto };
    if (lk === 'butter') return { font: b.titleFont, size: 10.5, color: onPhoto ? '#FFFFFF' : b.ink, upper: false, bg: 'none', shadow: onPhoto };
    if (onPhoto) return { font: b.titleFont, size: 9, color: b.textBg === 'none' ? '#FFFFFF' : b.ink, upper: b.upper, bg: b.textBg === 'none' ? 'none' : b.textBg, bgColor: b.textBg === 'none' ? b.accent : '#FFFFFF', shadow: b.textBg === 'none' };
    return { font: b.titleFont, size: 9, color: b.ink, upper: b.upper, bg: b.textBg, bgColor: b.bg2 };
  }
  if (role === 'number') return { font: b.titleFont, size: 14, color: b.accent, upper: false, bg: 'none' };
  if (role === 'handle') return { font: b.bodyFont === 'caveat' ? 'dmsans' : b.bodyFont, size: 2.8, color: onPhoto ? '#FFFFFF' : b.ink, upper: false, bg: 'none', shadow: onPhoto };
  if (role === 'small') return onPhoto ? { font: b.bodyFont, size: 3.6, color: b.ink, upper: true, bg: 'pill', bgColor: b.accent } : { font: b.bodyFont, size: 3.6, color: b.accent, upper: true, bg: 'none' };
  // body
  if (lk === 'scrapbook') return { font: b.bodyFont, size: 6.5, color: '#1A1A1A', bg: 'card', bgColor: '#FFFFFF', shadow: false };
  if (lk === 'pop' && onPhoto) return { font: b.bodyFont, size: 4.6, color: '#1A1A1A', bg: 'card', bgColor: '#FFFFFF', shadow: false };
  return onPhoto ? { font: b.bodyFont, size: 5, color: b.ink, bg: 'box', bgColor: '#FFFFFF' } : { font: b.bodyFont, size: 5, color: b.ink, bg: 'none' };
}
export function roleOf(l: TextL): TextRole {
  if (l.role) return l.role;
  if (/^@\S+$/.test(l.text.trim())) return 'handle';
  if (/^\d{1,2}$/.test(l.text.trim())) return 'number';
  if (/^[★✦✶✨♥]+$/.test(l.text.trim())) return 'deco';
  return l.size >= 7.5 ? 'title' : l.size <= 3.8 ? 'small' : 'body';
}
/** Pone tu estilo en todo el diseño: fondos de color, letras y colores. Respeta posiciones, tamaños y fotos. */
export function applyBrand(d: Doc, b: Brand): Doc {
  return {
    ...d,
    slides: d.slides.map((s) => {
      const onPhoto = (s.bg.kind === 'img' && !isPaper(s.bg)) || s.layers.some((l) => l.type === 'img' && l.w >= 90 && l.shape !== 'phone');
      const bg: Bg = s.bg.kind === 'img' ? s.bg : { ...s.bg, color: b.bg, color2: b.bg2 };
      const layers = s.layers.map((l) => {
        if (l.type !== 'text') return l;
        // Un mini tag conserva su color y su letra al cambiar de estilo.
        if (l.bg === 'tag') return l;
        const role = roleOf(l);
        const st = styleFor(b, role, onPhoto && !l.behind);
        const keep = l.behind ? { color: l.color, bg: l.bg } : {};
        return { ...l, ...st, size: l.size, ...keep, role } as TextL;
      });
      return { ...s, bg, layers };
    })
  };
}
/** La foto que se ve en una diapositiva: la del fondo o la más grande de encima. Vacío si no tiene. */
export function photoOf(s: Slide): string {
  if (s.bg.kind === 'img' && s.bg.fileId && !isPaper(s.bg)) return s.bg.fileId;
  return s.layers.filter((l): l is ImgL => l.type === 'img' && !l.cut && !isSticker(l.fileId)).sort((a, b) => b.w - a.w)[0]?.fileId ?? '';
}
/** Cambia la foto de una diapositiva y deja textos, lugares y stickers como están. Si no tenía foto, se la pone de fondo. */
export function swapPhoto(s: Slide, fileId: string, b: Brand): Slide {
  // Con un iPhone en la diapositiva, la foto va dentro de su pantalla.
  const dev = s.layers.find((l) => l.type === 'img' && l.shape === 'phone');
  if (dev) return { ...s, layers: s.layers.map((l) => (l.id === dev.id ? ({ ...l, fileId, origId: fileId, cx: 0, cy: 0, cz: 1 } as Layer) : l)) };
  if (s.bg.kind === 'img' && !isPaper(s.bg)) return { ...s, bg: { ...s.bg, fileId, zoom: 1, ox: 0, oy: 0 } };
  const now = photoOf(s);
  if (now) return { ...s, layers: s.layers.map((l) => (l.type === 'img' && l.fileId === now ? { ...l, fileId, origId: fileId, cx: 0, cy: 0, cz: 1 } : l)) };
  // Letra clara y sombra, como en las demás diapositivas con foto.
  return applyBrand({ size: '45', cur: 0, slides: [{ ...s, bg: { ...photoBg(fileId, b), dim: 45 } }] }, b).slides[0];
}
/** Toma tu estilo de lo que ya diseñaste: letra y colores del texto elegido y el fondo de la diapositiva. */
export function brandFromText(b: Brand, l: TextL, s: Slide): Brand {
  if (l.bg === 'tag') return b;
  const role = roleOf(l);
  const next: Brand = { ...b };
  if (role === 'title' || role === 'number') {
    next.titleFont = l.font;
    next.upper = l.upper;
    next.textBg = l.bg === 'card' || l.bg === 'cut' ? 'none' : l.bg;
  } else next.bodyFont = l.font;
  if (role === 'number' || role === 'small') next.accent = l.color;
  else if (s.bg.kind !== 'img') next.ink = l.color;
  if (l.bg !== 'none' && l.bg !== 'card' && l.bg !== 'cut' && role !== 'small') next.bg2 = l.bgColor;
  if (s.bg.kind !== 'img') {
    next.bg = s.bg.color;
    if (s.bg.kind === 'grad') next.bg2 = s.bg.color2;
  }
  return next;
}

// ---------- Guardar en el dispositivo ----------
const KEY = (m: string) => `dc_design_v1_${m}`;
export function loadDoc(mode: DesignMode): Doc {
  try {
    const raw = localStorage.getItem(KEY(mode));
    if (raw) {
      const d = JSON.parse(raw) as Doc;
      if (d && Array.isArray(d.slides) && d.slides.length) return { ...d, cur: Math.min(d.cur ?? 0, d.slides.length - 1) };
    }
  } catch {
    /* sin almacenamiento */
  }
  return { size: mode === 'cover' ? '916' : '45', slides: [newSlide()], cur: 0 };
}
export function saveDoc(mode: DesignMode, d: Doc) {
  try {
    localStorage.setItem(KEY(mode), JSON.stringify(d));
  } catch {
    /* ignorar */
  }
}
const OPEN_KEY = 'dc_design_open';
/** Deja un diseño listo para abrirlo en Portadas y carruseles. */
export function queueOpen(mode: DesignMode, d: Doc) {
  try {
    sessionStorage.setItem(OPEN_KEY, JSON.stringify({ mode, doc: d }));
  } catch {
    /* ignorar */
  }
}
export function peekOpen(): { mode: DesignMode; doc: Doc } | null {
  try {
    const raw = sessionStorage.getItem(OPEN_KEY);
    return raw ? (JSON.parse(raw) as { mode: DesignMode; doc: Doc }) : null;
  } catch {
    return null;
  }
}
/** El diseño que espera para este modo. No lo borra: si el iPad interrumpe la apertura, sigue ahí. */
export function waiting(mode: DesignMode): Doc | null {
  const p = peekOpen();
  return p && p.mode === mode && Array.isArray(p.doc?.slides) && p.doc.slides.length ? p.doc : null;
}
/** Ya está abierto en pantalla: se quita de la espera. */
export function clearOpen(mode: DesignMode) {
  if (peekOpen()?.mode !== mode) return;
  try {
    sessionStorage.removeItem(OPEN_KEY);
  } catch {
    /* ignorar */
  }
}

// ---------- Dibujo ----------
/** Los textos «detrás de mí» se dibujan justo antes del primer recorte. */
export function order(layers: Layer[]): Layer[] {
  if (!layers.some((l) => l.type === 'img' && l.cut)) return layers;
  const behind = layers.filter((l) => l.type === 'text' && l.behind);
  const rest = layers.filter((l) => !(l.type === 'text' && l.behind));
  const i = rest.findIndex((l) => l.type === 'img' && l.cut);
  rest.splice(i, 0, ...behind);
  return rest;
}

/** Ancho del papelito de cada letra. */
const cutCells = (g: CanvasRenderingContext2D, t: string, fs: number) => Array.from(t, (c) => (c === ' ' ? fs * 0.4 : Math.max(g.measureText(c).width, fs * 0.34) + fs * 0.36));
const CUT: [string, string][] = [['#F47CC0', '#FF7E5F'], ['#6DB9EE', '#D77A92'], ['#F26FBE', '#4F9B45'], ['#FFD15C', '#4A7BD0'], ['#9ED8A4', '#E0407B'], ['#C6A5F0', '#FFB03A']];
type Lay = { lines: string[]; fs: number; lh: number; w: number; h: number };
export function layoutText(g: CanvasRenderingContext2D, l: TextL, W: number): Lay {
  const fs = (W * l.size) / 100;
  const f = fontOf(l.font);
  g.font = `${f.weight} ${fs}px ${f.css}`;
  const raw = (l.upper ? l.text.toUpperCase() : l.text).split('\n');
  const maxW = W * ((l.wrap ?? (l.bg === 'card' ? 70 : 84)) / 100);
  const wide = (t: string) => (l.bg === 'cut' ? cutCells(g, t, fs).reduce((a, c) => a + c, 0) : g.measureText(t).width);
  const lines: string[] = [];
  for (const para of raw) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let cur = '';
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (cur && wide(t) > maxW) {
        lines.push(cur);
        cur = w;
      } else cur = t;
    }
    lines.push(cur);
  }
  const lh = fs * (l.bg === 'cut' ? Math.max(1.36, l.lh ?? 0) : (l.lh ?? 1.18));
  let w = 0;
  for (const ln of lines) w = Math.max(w, wide(ln));
  return { lines, fs, lh, w, h: lines.length * lh };
}

/** La caja de un mini tag alrededor de su texto. */
const tagBox = (t: Lay) => ({ w: t.w + t.fs * 1.7, h: t.h + t.fs * 0.86 });
let arrowPath: Path2D | null = null;
function drawTag(g: CanvasRenderingContext2D, l: TextL, t: Lay) {
  const { w, h } = tagBox(t);
  const k = l.tag ?? 'pildora';
  g.save();
  shade(g, 'rgba(16,34,74,.26)', t.fs * 0.8, t.fs * 0.3);
  g.fillStyle = l.bgColor;
  g.beginPath();
  g.roundRect(-w / 2, -h / 2, w, h, k === 'pildora' ? h / 2 : t.fs * (k === 'caja' ? 0.22 : 0.62));
  g.fill();
  if (k === 'cursor' || k === 'cursor2') {
    arrowPath ??= new Path2D(TAG_ARROW);
    const s = (t.fs * 1.7) / 24;
    g.translate((k === 'cursor' ? -1 : 1) * (w / 2 + t.fs * 0.75), -h / 2 - t.fs * 1.15);
    g.scale(k === 'cursor' ? s : -s, s);
    g.fill(arrowPath);
    g.shadowColor = 'transparent';
    g.lineWidth = 1.8;
    g.lineJoin = 'round';
    g.strokeStyle = '#FFFFFF';
    g.stroke(arrowPath);
  }
  g.restore();
}
/** Un mini tag guardado, como texto del diseño. */
export function tagLayer(b: Brand, t: Tag, at: Partial<TextL> = {}): TextL {
  return brandText(b, 'label', t.es, { font: 'intertight', size: (5.6 * t.size) / 100, color: t.color || onColor(t.bg), bg: 'tag', tag: t.shape, bgColor: t.bg, rot: t.rot, upper: false, outline: false, shadow: false, align: 'center', wrap: 90, lh: 1.14, ...at });
}
export const tagOf = (l: TextL): Tag => ({ id: l.id, es: l.text.replace(/\s+/g, ' ').trim().slice(0, 40), en: '', shape: l.tag ?? 'pildora', bg: l.bgColor, color: l.color, size: Math.max(60, Math.min(260, Math.round((l.size / 5.6) * 100))), rot: Math.round(l.rot) });

export type GetImg = (id: string) => HTMLImageElement | undefined;

export function boundsOf(g: CanvasRenderingContext2D, l: Layer, W: number, getImg: GetImg): { w: number; h: number } {
  if (l.type === 'text') {
    const t = layoutText(g, l, W);
    if (l.bg === 'card') return { w: Math.max(t.w, W * 0.62) + t.fs * 2.4, h: t.h + t.fs * 3 };
    if (l.bg === 'tag') return tagBox(t);
    return { w: t.w + t.fs * 0.6, h: t.h + t.fs * 0.3 };
  }
  const w = (l.w * W) / 100;
  if (l.type === 'shape') return { w, h: Math.max(w * l.r, W * 0.012) };
  const im = getImg(l.fileId);
  if (l.shape) {
    const q = FRAME_R[l.shape] ?? (im ? im.naturalHeight / im.naturalWidth : 1);
    return { w, h: w * q };
  }
  if (l.frame === 'polaroid') return { w: w * 1.1, h: w * 1.1 + w * 0.26 };
  return { w, h: im ? (w * im.naturalHeight) / im.naturalWidth : w };
}

const FRAME_R: Record<Frame, number | null> = { round: null, circle: 1, square: 1, tall: 1.25, arch: 1.35, wide: 0.66, torn: 0.62, phone: 2.07 };
/** Las sombras del lienzo no siguen la escala: sin esto la descarga salía distinta a la vista previa. */
function scaleOf(g: CanvasRenderingContext2D): number {
  const m = g.getTransform();
  return Math.hypot(m.a, m.b) || 1;
}
function shade(g: CanvasRenderingContext2D, color: string, blur: number, dy: number) {
  const k = scaleOf(g);
  g.shadowColor = color;
  g.shadowBlur = blur * k;
  g.shadowOffsetY = dy * k;
}

// ---------- Ajustes de foto ----------
const tunedMap = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();
const plain = (a?: Adj) => !a || (!a.light && !a.contrast && !a.color && !a.warm);
/** Luz, contraste, color y calidez, punto por punto: Safari no admite `filter` en canvas. */
function tuned(im: HTMLImageElement, a: Adj | undefined, max: number): CanvasImageSource {
  if (plain(a) || !a) return im;
  const key = `${max}|${a.light}|${a.contrast}|${a.color}|${a.warm}`;
  const mine = tunedMap.get(im) ?? new Map<string, HTMLCanvasElement>();
  tunedMap.set(im, mine);
  const old = mine.get(key);
  if (old) return old;
  const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.naturalWidth * k));
  c.height = Math.max(1, Math.round(im.naturalHeight * k));
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return im;
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, 0, 0, c.width, c.height);
  const px = g.getImageData(0, 0, c.width, c.height);
  const d = px.data;
  const lit = a.light * 0.9;
  const con = a.contrast >= 0 ? 1 + a.contrast / 110 : 1 + a.contrast / 160;
  const sat = 1 + a.color / 100;
  const hot = a.warm * 0.35;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const R = (d[i] - 128) * con + 128 + lit + hot;
    const G = (d[i + 1] - 128) * con + 128 + lit;
    const B = (d[i + 2] - 128) * con + 128 + lit - hot;
    const y = 0.3 * R + 0.59 * G + 0.11 * B;
    d[i] = y + (R - y) * sat;
    d[i + 1] = y + (G - y) * sat;
    d[i + 2] = y + (B - y) * sat;
  }
  g.putImageData(px, 0, 0);
  if (mine.size > 3) mine.delete([...mine.keys()][0]);
  mine.set(key, c);
  return c;
}

/** Borde alrededor de la silueta, como un sticker recortado. */
const edges = new WeakMap<HTMLImageElement, Map<string, { c: HTMLCanvasElement; pad: number }>>();
function edgeOf(im: HTMLImageElement, pct: number, color: string): { c: HTMLCanvasElement; pad: number } | null {
  const mine = edges.get(im) ?? new Map<string, { c: HTMLCanvasElement; pad: number }>();
  edges.set(im, mine);
  const key = `${pct}|${color}`;
  const old = mine.get(key);
  if (old) return old;
  const k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight));
  const w = Math.round(im.naturalWidth * k);
  const h = Math.round(im.naturalHeight * k);
  const e = (w * pct) / 100;
  const pad = e / w;
  const c = document.createElement('canvas');
  c.width = Math.round(w + e * 2);
  c.height = Math.round(h + e * 2);
  const g = c.getContext('2d');
  if (!g) return null;
  for (let i = 0; i < 28; i++) g.drawImage(im, e + Math.cos((i / 28) * Math.PI * 2) * e, e + Math.sin((i / 28) * Math.PI * 2) * e, w, h);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  const out = { c, pad };
  if (mine.size > 4) mine.clear();
  mine.set(key, out);
  return out;
}

/** Papel roto arriba y abajo. `grow`: cuánto asoma el borde blanco. Siempre el mismo corte. */
function tornPath(w: number, h: number, grow = 0): Path2D {
  const p = new Path2D();
  const n = 72;
  const cut = (i: number, k: number) => {
    const r = (a: number) => { const v = Math.sin((i + 3) * a + k * 78.2) * 43758.5; return v - Math.floor(v) - 0.5; };
    return h * (0.03 * Math.sin(i * 0.33 + k) + 0.02 * Math.sin(i * 0.91 + k * 2) + 0.022 * r(12.9));
  };
  for (let i = 0; i <= n; i++) p[i ? 'lineTo' : 'moveTo'](-w / 2 + (w * i) / n, -h / 2 + h * 0.07 + cut(i, 1) - grow * (1 + 0.5 * Math.sin(i * 1.7)));
  for (let i = n; i >= 0; i--) p.lineTo(-w / 2 + (w * i) / n, h / 2 - h * 0.07 + cut(i, 4) + grow * (1 + 0.5 * Math.sin(i * 2.1)));
  p.closePath();
  return p;
}
function framePath(shape: Frame, w: number, h: number, flat = false): Path2D {
  if (shape === 'torn') return tornPath(w, h);
  const p = new Path2D();
  if (flat) p.rect(-w / 2, -h / 2, w, h);
  else if (shape === 'circle') p.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (shape === 'arch') {
    p.moveTo(-w / 2, h / 2);
    p.lineTo(-w / 2, -h / 2 + w / 2);
    p.arc(0, -h / 2 + w / 2, w / 2, Math.PI, 0);
    p.lineTo(w / 2, h / 2);
    p.closePath();
  } else p.roundRect(-w / 2, -h / 2, w, h, w * (shape === 'round' ? 0.06 : 0.035));
  return p;
}

// ---------- Papel ----------
let paperC: HTMLCanvasElement | null = null;
/** Arrugas suaves de papel, siempre las mismas. A lo ancho empata consigo misma: el carrusel sigue sin cortes. */
function paperTex(): HTMLCanvasElement | null {
  if (paperC) return paperC;
  const [w, h] = [360, 450];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  const r = (x: number, y: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x: number, y: number, n: number, s: number) => {
    const [fx, fy] = [(x / w) * n, (y / w) * n];
    const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
    const m = (t: number) => t * t * (3 - 2 * t);
    const [u, v] = [m(fx - ix), m(fy - iy)];
    const a = r(ix % n, iy, s) * (1 - u) + r((ix + 1) % n, iy, s) * u;
    const b = r(ix % n, iy + 1, s) * (1 - u) + r((ix + 1) % n, iy + 1, s) * u;
    return a * (1 - v) + b * v;
  };
  // Dobleces: planos rectos que se cruzan, como una hoja que se arrugó y se volvió a estirar.
  const pts = Array.from({ length: 34 }, (_, i) => [r(i, 1, 4) * w, r(i, 2, 4) * h, r(i, 3, 4) - 0.5, r(i, 4, 4) * 6.28]);
  const facet = (x: number, y: number) => {
    let near = 1e9;
    let out = 0;
    for (const [a, b, lum, dir] of pts) for (const k of [-w, 0, w]) {
      const [dx, dy] = [x - a - k, y - b];
      const q = dx * dx + dy * dy;
      if (q < near) { near = q; out = lum + (dx * Math.cos(dir) + dy * Math.sin(dir)) / 95; }
    }
    return out;
  };
  const px = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const soft = noise(x, y, 5, 1) * 0.6 + noise(x, y, 11, 2) * 0.4 - 0.5;
    const v = soft * 0.3 + facet(x, y) * 0.16 + (r(x, y, 9) - 0.5) * 0.045;
    const o = (y * w + x) * 4;
    px.data[o] = px.data[o + 1] = px.data[o + 2] = v > 0 ? 255 : 40;
    px.data[o + 3] = Math.min(120, Math.abs(v) * (v > 0 ? 420 : 210));
  }
  g.putImageData(px, 0, 0);
  paperC = c;
  return c;
}

// ---------- Formas ----------
function shapePath(kind: ShapeKind, w: number, h: number): Path2D {
  const p = new Path2D();
  const poly = (n: number, inner: number, turn = -Math.PI / 2) => {
    for (let i = 0; i < n * 2; i++) {
      const q = i % 2 ? inner : 1;
      const a = turn + (i * Math.PI) / n;
      p[i ? 'lineTo' : 'moveTo']((Math.cos(a) * q * w) / 2, (Math.sin(a) * q * h) / 2);
    }
    p.closePath();
  };
  if (kind === 'rect') p.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.12);
  else if (kind === 'circle') p.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (kind === 'line') {
    p.moveTo(-w / 2, 0);
    p.lineTo(w / 2, 0);
  } else if (kind === 'arrow') {
    p.moveTo(-w / 2, h * 0.2);
    p.quadraticCurveTo(0, -h * 0.6, w / 2, 0);
    p.moveTo(w * 0.36, -h * 0.36);
    p.lineTo(w / 2, 0);
    p.lineTo(w * 0.3, h * 0.3);
  } else if (kind === 'underline') {
    p.moveTo(-w / 2, h * 0.1);
    p.bezierCurveTo(-w * 0.2, -h * 0.5, w * 0.2, -h * 0.3, w / 2, -h * 0.1);
    p.bezierCurveTo(w * 0.1, h * 0.05, -w * 0.1, h * 0.2, -w * 0.3, h * 0.45);
  } else if (kind === 'scribble') {
    p.moveTo(w * 0.1, -h * 0.5);
    p.bezierCurveTo(-w * 0.6, -h * 0.55, -w * 0.62, h * 0.5, 0, h * 0.48);
    p.bezierCurveTo(w * 0.66, h * 0.46, w * 0.6, -h * 0.52, -w * 0.18, -h * 0.4);
  } else if (kind === 'wave') {
    p.moveTo(-w / 2, 0);
    for (let i = 0; i < 6; i++) p.quadraticCurveTo(-w / 2 + (w * (i + 0.5)) / 6, i % 2 ? h : -h, -w / 2 + (w * (i + 1)) / 6, 0);
  } else if (kind === 'check') {
    const s = h / 2;
    for (let r = 0; r < 2; r++) for (let i = r; i * s < w - 0.5; i += 2) p.rect(-w / 2 + i * s, -h / 2 + r * s, Math.min(s, w - i * s), s);
  } else if (kind === 'awning') {
    const s = w / 9;
    for (let i = 0; i < 9; i += 2) p.roundRect(-w / 2 + i * s, -h / 2, s, h, [0, 0, s / 2, s / 2]);
  } else if (kind === 'curl') {
    p.moveTo(-w / 2, -h * 0.3);
    p.bezierCurveTo(-w * 0.42, h * 0.55, -w * 0.02, h * 0.62, 0, h * 0.02);
    p.bezierCurveTo(w * 0.01, -h * 0.42, -w * 0.2, -h * 0.3, -w * 0.12, h * 0.1);
    p.bezierCurveTo(-w * 0.04, h * 0.42, w * 0.26, h * 0.34, w * 0.46, h * 0.02);
  } else if (kind === 'sol') {
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      p.moveTo(0, 0);
      p.lineTo(Math.cos(a) * w * 0.6, Math.sin(a) * w * 0.6);
      p.lineTo(Math.cos(a + Math.PI / 14) * w * 0.6, Math.sin(a + Math.PI / 14) * w * 0.6);
      p.closePath();
    }
  } else if (kind === 'rayos') {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * (0.98 - i * 0.2);
      p.moveTo(Math.cos(a) * w * 0.3, h * 0.4 + Math.sin(a) * h * 0.42);
      p.lineTo(Math.cos(a) * w * 0.5, h * 0.4 + Math.sin(a) * h * 0.86);
    }
  } else if (kind === 'confeti') {
    for (let i = 0; i < 11; i++) {
      const q = (k: number) => { const v = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return v - Math.floor(v); };
      const s = w * (0.022 + q(3) * 0.022);
      const [cx, cy] = [(q(1) - 0.5) * w * 0.94, (q(2) - 0.5) * h * 0.94];
      for (let k = 0; k < 10; k++) {
        const a = q(4) * 2 + (k * Math.PI) / 5;
        p[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * s * (k % 2 ? 0.45 : 1), cy + Math.sin(a) * s * (k % 2 ? 0.45 : 1));
      }
      p.closePath();
    }
  } else if (kind === 'star') poly(5, 0.46);
  else if (kind === 'burst') poly(14, 0.8);
  else if (kind === 'sparkle') {
    p.moveTo(0, -h / 2);
    p.quadraticCurveTo(w * 0.07, -h * 0.07, w / 2, 0);
    p.quadraticCurveTo(w * 0.07, h * 0.07, 0, h / 2);
    p.quadraticCurveTo(-w * 0.07, h * 0.07, -w / 2, 0);
    p.quadraticCurveTo(-w * 0.07, -h * 0.07, 0, -h / 2);
  } else if (kind === 'heart') {
    p.moveTo(0, h / 2);
    p.bezierCurveTo(-w * 0.75, -h * 0.02, -w * 0.45, -h * 0.72, 0, -h * 0.24);
    p.bezierCurveTo(w * 0.45, -h * 0.72, w * 0.75, -h * 0.02, 0, h / 2);
  } else if (kind === 'tape') {
    const n = 7;
    p.moveTo(-w / 2, -h / 2);
    p.lineTo(w / 2, -h / 2);
    for (let i = 1; i <= n; i++) p.lineTo(w / 2 - (i % 2 ? h * 0.14 : 0), -h / 2 + (h * i) / n);
    p.lineTo(-w / 2, h / 2);
    for (let i = n - 1; i >= 0; i--) p.lineTo(-w / 2 + (i % 2 ? h * 0.14 : 0), -h / 2 + (h * i) / n);
    p.closePath();
  } else {
    p.roundRect(-w / 2, -h / 2, w, h * 0.8, Math.min(w, h) * 0.22);
    p.moveTo(-w * 0.22, h * 0.29);
    p.lineTo(-w * 0.3, h / 2);
    p.lineTo(-w * 0.04, h * 0.29);
  }
  return p;
}
const OPEN_SHAPES: ShapeKind[] = ['line', 'arrow', 'underline', 'scribble', 'wave', 'curl', 'rayos'];
export const isLine = (k: ShapeKind) => OPEN_SHAPES.includes(k);

// ---------- Paneles ----------
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3').slice(0, 6), 16) || 0;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
/** Lienzos de trabajo que se reutilizan: crear uno nuevo en cada cuadro llena la memoria del iPad. */
const pool: HTMLCanvasElement[] = [];
function scratch(i: number, w: number, h: number): CanvasRenderingContext2D | null {
  const c = (pool[i] ??= document.createElement('canvas'));
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const x = c.getContext('2d');
  if (x) x.imageSmoothingQuality = 'high';
  return x;
}
/** Desenfoca lo que ya está dibujado detrás del panel. Achica y agranda, porque Safari no admite `filter` en canvas. */
function frost(g: CanvasRenderingContext2D, p: Path2D, w: number, h: number, soft: number) {
  const m = g.getTransform();
  const src = g.canvas;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [x, y] of [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) {
    xs.push(m.a * x + m.c * y + m.e);
    ys.push(m.b * x + m.d * y + m.f);
  }
  const x0 = Math.max(0, Math.floor(Math.min(...xs)));
  const y0 = Math.max(0, Math.floor(Math.min(...ys)));
  const bw = Math.min(src.width, Math.ceil(Math.max(...xs))) - x0;
  const bh = Math.min(src.height, Math.ceil(Math.max(...ys))) - y0;
  if (bw < 2 || bh < 2) return;
  // Siempre la misma medida de trabajo: la descarga queda igual que la vista previa.
  const k = 0.25 / scaleOf(g);
  const sizes: [number, number][] = [[Math.max(2, Math.round(bw * k)), Math.max(2, Math.round(bh * k))]];
  const steps = 1 + Math.round((Math.min(100, soft) / 100) * 4);
  for (let i = 0; i < steps; i++) sizes.push([Math.max(1, Math.round(sizes[i][0] / 2)), Math.max(1, Math.round(sizes[i][1] / 2))]);
  let cur: CanvasImageSource = src;
  let from = [x0, y0, bw, bh];
  const path = [...sizes, ...sizes.slice(0, -1).reverse()];
  path.forEach(([a, b], i) => {
    const q = scratch(i, a, b);
    if (!q) return;
    q.drawImage(cur, from[0], from[1], from[2], from[3], 0, 0, a, b);
    cur = q.canvas;
    from = [0, 0, a, b];
  });
  g.save();
  g.clip(p);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, from[2], from[3], x0, y0, bw, bh);
  g.restore();
}
function drawPanel(g: CanvasRenderingContext2D, l: ShapeL, W: number) {
  const w = (l.w * W) / 100;
  const h = w * l.r;
  const look = l.panel ?? 'claro';
  const u = W / 100;
  const p = new Path2D();
  p.roundRect(-w / 2, -h / 2, w, h, (Math.min(w, h) * (l.round ?? 0)) / 100);
  const a = (l.tint ?? 60) / 100;
  g.globalAlpha *= l.opacity;
  if (l.shadow && look !== 'marco') {
    // La sombra va solo por fuera: un panel transparente no se ve sucio por dentro.
    g.save();
    const out = new Path2D();
    out.rect(-w * 2, -h / 2 - W * 2, w * 4, h + W * 4);
    out.addPath(p);
    g.clip(out, 'evenodd');
    shade(g, 'rgba(8,14,34,.34)', u * 4.2, u * 1.4);
    g.fillStyle = '#000';
    g.fill(p);
    g.restore();
  }
  if (look === 'marco') {
    g.strokeStyle = l.color;
    g.lineWidth = u * (l.stroke || 0.6);
    g.stroke(p);
    return;
  }
  if ((look === 'cristal' || look === 'humo') && (l.soft ?? 60) > 0) frost(g, p, w, h, l.soft ?? 60);
  g.fillStyle = rgba(l.color, a);
  g.fill(p);
  g.save();
  g.clip(p);
  if (look === 'cristal') {
    // Brillo de vidrio: más luz arriba a la izquierda.
    const s = g.createLinearGradient(-w / 2, -h / 2, w * 0.2, h / 2);
    s.addColorStop(0, 'rgba(255,255,255,.34)');
    s.addColorStop(0.45, 'rgba(255,255,255,.05)');
    s.addColorStop(1, 'rgba(255,255,255,.14)');
    g.fillStyle = s;
    g.fillRect(-w / 2, -h / 2, w, h);
  } else if (look === 'nota') {
    const s = g.createLinearGradient(0, -h / 2, 0, h / 2);
    s.addColorStop(0, 'rgba(0,0,0,.05)');
    s.addColorStop(0.16, 'rgba(0,0,0,0)');
    s.addColorStop(0.8, 'rgba(255,255,255,0)');
    s.addColorStop(1, 'rgba(255,255,255,.22)');
    g.fillStyle = s;
    g.fillRect(-w / 2, -h / 2, w, h);
  } else if (look === 'libreta') {
    g.lineWidth = u * 0.16;
    g.strokeStyle = `rgba(70,120,190,${0.34 * Math.max(a, 0.5)})`;
    g.beginPath();
    for (let y = -h / 2 + u * 11; y < h / 2 - u * 2; y += u * 6) {
      g.moveTo(-w / 2, y);
      g.lineTo(w / 2, y);
    }
    g.stroke();
    g.strokeStyle = `rgba(222,80,104,${0.6 * Math.max(a, 0.5)})`;
    g.beginPath();
    g.moveTo(-w / 2 + u * 8, -h / 2);
    g.lineTo(-w / 2 + u * 8, h / 2);
    g.stroke();
  } else if (look === 'ventana') {
    g.fillStyle = 'rgba(18,26,62,.07)';
    g.fillRect(-w / 2, -h / 2, w, u * 7);
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(-w / 2 + u * (4.4 + i * 3.1), -h / 2 + u * 3.5, u * 0.95, 0, Math.PI * 2);
      g.fill();
    });
  }
  g.restore();
  if (l.edge) {
    g.strokeStyle = look === 'cristal' || look === 'claro' ? 'rgba(255,255,255,.85)' : look === 'humo' ? 'rgba(255,255,255,.32)' : 'rgba(18,26,62,.22)';
    g.lineWidth = u * 0.24;
    g.stroke(p);
  }
  if (look === 'nota') {
    g.fillStyle = 'rgba(255,255,255,.62)';
    g.rotate(-0.045);
    g.fillRect(-u * 9, -h / 2 - u * 2.6, u * 18, u * 5.2);
  }
}
function drawShape(g: CanvasRenderingContext2D, l: ShapeL, W: number) {
  if (l.panel) return drawPanel(g, l, W);
  const w = (l.w * W) / 100;
  if (l.kind === 'roto' || l.kind === 'cuadro') {
    const h = w * l.r;
    g.globalAlpha *= l.opacity;
    g.save();
    if (l.shadow) shade(g, 'rgba(40,28,20,.3)', W * 0.014, W * 0.004);
    g.fillStyle = '#FFFDF8';
    g.fill(tornPath(w, h, W * 0.006));
    g.restore();
    const cut = tornPath(w, h);
    g.save();
    g.fillStyle = l.color;
    g.fill(cut);
    g.clip(cut);
    if (l.kind === 'cuadro') {
      g.strokeStyle = 'rgba(120,60,80,.2)';
      g.lineWidth = W * 0.0022;
      g.beginPath();
      const u = W * 0.058;
      for (let x = -w / 2; x <= w / 2; x += u) { g.moveTo(x, -h / 2); g.lineTo(x, h / 2); }
      for (let y = -h / 2; y <= h / 2; y += u) { g.moveTo(-w / 2, y); g.lineTo(w / 2, y); }
      g.stroke();
    }
    const tx = paperTex();
    if (tx) for (let x = -w / 2; x < w / 2; x += W * 0.8) for (let y = -h / 2; y < h / 2; y += W) g.drawImage(tx, x, y, W * 0.8, W);
    g.restore();
    return;
  }
  const p = shapePath(l.kind, w, w * l.r);
  g.globalAlpha *= l.opacity;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (l.shadow) shade(g, 'rgba(0,0,0,.28)', W * 0.018, W * 0.008);
  if (l.stroke > 0 || isLine(l.kind)) {
    g.strokeStyle = l.color;
    g.lineWidth = (W * (l.stroke || 1)) / 100;
    if (l.dash) g.setLineDash([g.lineWidth * 2.6, g.lineWidth * 2.4]);
    g.stroke(p);
    g.setLineDash([]);
    if (l.kind === 'curl') {
      const s = w * 0.075;
      g.translate(w * 0.5, -w * l.r * 0.04);
      g.rotate(-0.62);
      g.fillStyle = l.color;
      g.beginPath();
      g.moveTo(s, 0);
      g.lineTo(-s, -s * 0.8);
      g.lineTo(-s, s * 0.8);
      g.fill();
    }
  } else {
    g.fillStyle = l.color;
    g.fill(p);
  }
}

/** Un iPhone con tu captura, tu foto o un color. Se dibuja con código: sirve a cualquier tamaño y en cualquier color. */
function drawPhone(g: CanvasRenderingContext2D, l: ImgL, W: number, im: HTMLImageElement | undefined, edit: boolean) {
  const w = (l.w * W) / 100;
  const h = w * (FRAME_R.phone ?? 2);
  const R = w * 0.165;
  const e = (w * (l.border ?? 3.4)) / 100;
  const shell = l.borderColor ?? '#14110E';
  const [sw, sh] = [w - e * 2, h - e * 2];
  const box = (x: number, y: number, a: number, b: number, r: number) => { const p = new Path2D(); p.roundRect(x, y, a, b, r); return p; };
  const body = box(-w / 2, -h / 2, w, h, R);
  g.globalAlpha *= l.opacity;
  // Botones de los lados, un poco más oscuros que el marco.
  for (const [x, y, k] of [[-1, 0.17, 0.035], [-1, 0.235, 0.065], [-1, 0.315, 0.065], [1, 0.26, 0.1]]) {
    const p = box(x < 0 ? -w / 2 - w * 0.012 : w / 2 - w * 0.012, -h / 2 + h * y, w * 0.024, h * k, w * 0.01);
    g.fillStyle = shell;
    g.fill(p);
    g.fillStyle = 'rgba(0,0,0,.26)';
    g.fill(p);
  }
  g.save();
  if (l.shadow) shade(g, 'rgba(16,24,54,.42)', w * 0.11, w * 0.055);
  g.fillStyle = shell;
  g.fill(body);
  g.restore();
  // Brillo del borde, para que el marco no se vea plano.
  g.save();
  g.clip(body);
  const m = g.createLinearGradient(-w / 2, 0, w / 2, 0);
  m.addColorStop(0, 'rgba(255,255,255,.5)');
  m.addColorStop(0.03, 'rgba(255,255,255,.1)');
  m.addColorStop(0.97, 'rgba(0,0,0,.06)');
  m.addColorStop(1, 'rgba(255,255,255,.42)');
  g.lineWidth = Math.max(1.5, e * 0.42);
  g.strokeStyle = m;
  g.stroke(body);
  g.restore();
  g.save();
  g.clip(box(-sw / 2, -sh / 2, sw, sh, Math.max(0, R - e)));
  g.fillStyle = l.screen ?? '#FFFFFF';
  g.fillRect(-sw / 2, -sh / 2, sw, sh);
  if (im) {
    const src = tuned(im, l.adj, edit ? 1300 : 4000);
    const k = (src instanceof HTMLImageElement ? src.naturalWidth : (src as HTMLCanvasElement).width) / im.naturalWidth;
    const z = (l.whole ? Math.min : Math.max)(sw / im.naturalWidth, sh / im.naturalHeight) * Math.max(1, l.cz ?? 1);
    const [a, b] = [im.naturalWidth * z, im.naturalHeight * z];
    g.save();
    if (l.flip) g.scale(-1, 1);
    g.drawImage(src, 0, 0, im.naturalWidth * k, im.naturalHeight * k, -a / 2 + ((sw - a) * (l.cx ?? 0)) / 100, -b / 2 + ((sh - b) * (l.cy ?? 0)) / 100, a, b);
    g.restore();
  } else if (edit) {
    // Solo mientras editas: en la descarga la pantalla sale con su color.
    g.fillStyle = 'rgba(18,26,62,.62)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${w * 0.075}px "DM Sans", sans-serif`;
    g.fillText(l.fileId ? 'Cargando…' : '+ Tu captura', 0, -sh / 2 + w * 0.29);
  }
  g.restore();
  if (!l.noIsland) {
    g.fillStyle = '#0B0A0A';
    g.fill(box(-w * 0.14, -h / 2 + e + w * 0.035, w * 0.28, w * 0.082, w * 0.05));
  }
}
function drawImg(g: CanvasRenderingContext2D, l: ImgL, W: number, getImg: GetImg, edit: boolean) {
  const im = getImg(l.fileId);
  const w = (l.w * W) / 100;
  if (l.shape === 'phone') return drawPhone(g, l, W, im, edit);
  if (!im) {
    // Hueco para tu foto: solo se ve mientras editas, nunca en la descarga.
    if (!edit) return;
    const q = l.shape ? (FRAME_R[l.shape] ?? 1) : l.frame === 'polaroid' ? 1.1 : 1;
    const p = l.shape ? framePath(l.shape, w, w * q, l.flat) : framePath('square', w, w * q, l.flat);
    g.fillStyle = 'rgba(255,255,255,.72)';
    g.fill(p);
    g.setLineDash([16, 12]);
    g.lineWidth = 4;
    g.strokeStyle = '#E6247C';
    g.stroke(p);
    g.setLineDash([]);
    g.fillStyle = '#121A3E';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${Math.max(24, w * 0.09)}px "DM Sans", sans-serif`;
    g.fillText(l.fileId ? 'Cargando…' : '+ Tu foto', 0, 0);
    return;
  }
  const src = tuned(im, l.adj, edit ? 1300 : 4000);
  const sx = (src instanceof HTMLImageElement ? src.naturalWidth : (src as HTMLCanvasElement).width) / im.naturalWidth;
  g.globalAlpha *= l.opacity;
  /** Recorta la foto a la proporción q (alto/ancho) con tu acercamiento y posición. */
  const crop = (q: number, y0: number) => {
    const h = w * q;
    const z = Math.max(1, l.cz ?? 1);
    const ih = im.naturalHeight / im.naturalWidth;
    const cw = (ih > q ? im.naturalWidth : im.naturalHeight / q) / z;
    const ch = cw * q;
    const ox = ((im.naturalWidth - cw) * ((l.cx ?? 0) + 50)) / 100;
    const oy = ((im.naturalHeight - ch) * ((l.cy ?? 0) + 50)) / 100;
    if (l.flip) g.scale(-1, 1);
    g.drawImage(src, ox * sx, oy * sx, cw * sx, ch * sx, -w / 2, -h / 2 + y0, w, h);
  };
  if (l.frame === 'polaroid') {
    // foto recortada a 10:11 dentro de un marco blanco, con sombra y cinta arriba
    const h = w * 1.1;
    const p = w * 0.05;
    g.save();
    shade(g, 'rgba(0,0,0,0.25)', w * 0.04, w * 0.012);
    g.fillStyle = l.borderColor ?? '#FFFFFF';
    g.fillRect(-w / 2 - p, -h / 2 - p - w * 0.08, w + p * 2, h + p * 2 + w * 0.16);
    g.restore();
    g.save();
    crop(1.1, -w * 0.08);
    g.restore();
    g.fillStyle = 'rgba(250,243,227,0.85)';
    g.rotate(-0.06);
    g.fillRect(-w * 0.16, -h / 2 - p - w * 0.08 - w * 0.05, w * 0.32, w * 0.09);
    return;
  }
  if (l.shape) {
    const q = FRAME_R[l.shape] ?? im.naturalHeight / im.naturalWidth;
    const p = framePath(l.shape, w, w * q, l.flat);
    if (l.shape === 'torn') {
      g.save();
      shade(g, 'rgba(0,0,0,.34)', w * 0.02, w * 0.008);
      g.fillStyle = l.borderColor ?? '#FFFFFF';
      g.fill(tornPath(w, w * q, w * 0.013));
      g.restore();
    } else if (l.shadow) {
      g.save();
      shade(g, 'rgba(0,0,0,.32)', w * 0.06, w * 0.02);
      g.fillStyle = '#fff';
      g.fill(p);
      g.restore();
    }
    g.save();
    g.clip(p);
    crop(q, 0);
    g.restore();
    if (l.border) {
      g.lineWidth = (w * l.border) / 100;
      g.strokeStyle = l.borderColor ?? '#FFFFFF';
      g.stroke(p);
    }
    return;
  }
  const h = (w * im.naturalHeight) / im.naturalWidth;
  if (l.flip) g.scale(-1, 1);
  if (l.shadow) shade(g, 'rgba(0,0,0,.35)', w * 0.05, w * 0.018);
  if (l.border) {
    const e = edgeOf(im, l.border, l.borderColor ?? '#FFFFFF');
    if (e) g.drawImage(e.c, -w / 2 - e.pad * w, -h / 2 - e.pad * w, w + e.pad * w * 2, h + e.pad * w * 2);
    g.shadowColor = 'transparent';
  }
  g.drawImage(src, -w / 2, -h / 2, w, h);
}

function drawText(g: CanvasRenderingContext2D, l: TextL, W: number, chars = 1) {
  const t = layoutText(g, l, W);
  const al = l.align ?? 'center';
  const seen = chars < 1 ? firstChars(t.lines, chars) : t.lines;
  g.globalAlpha *= l.opacity ?? 1;
  g.textAlign = al;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const top = -t.h / 2;
  if (l.bg === 'cut') {
    // Letras de revista: cada una en su papelito, un poco torcidas y siempre iguales.
    const tx = paperTex();
    let n = 0;
    g.textAlign = 'center';
    t.lines.forEach((ln, i) => {
      const cells = cutCells(g, ln, t.fs);
      const wide = cells.reduce((a, c) => a + c, 0);
      let x = al === 'left' ? -t.w / 2 : al === 'right' ? t.w / 2 - wide : -wide / 2;
      Array.from(ln).forEach((ch, k) => {
        const cw = cells[k];
        const cx = x + cw / 2;
        x += cw;
        if (ch === ' ') return;
        const q = (a: number) => { const v = Math.sin(n * 12.9 + ch.charCodeAt(0) * 3.7 + a * 78.2) * 43758.5; return v - Math.floor(v) - 0.5; };
        const [paper, ink] = CUT[n % CUT.length];
        n++;
        if (k >= Array.from(seen[i] ?? '').length) return;
        g.save();
        g.translate(cx, top + (i + 0.5) * t.lh + q(1) * t.fs * 0.06);
        g.rotate(q(2) * 0.12);
        const [pw, ph] = [cw * 0.97, t.fs * 1.24];
        const p = new Path2D();
        const pts = [[-0.5, -0.5], [-0.1, -0.47], [0.5, -0.5], [0.47, 0.05], [0.5, 0.5], [0.05, 0.47], [-0.5, 0.5], [-0.46, -0.05]];
        pts.forEach(([a, b], m) => p[m ? 'lineTo' : 'moveTo']((a + q(m + 3) * 0.07) * pw, (b + q(m + 13) * 0.05) * ph));
        p.closePath();
        g.save();
        shade(g, 'rgba(20,10,20,.32)', t.fs * 0.1, t.fs * 0.04);
        g.fillStyle = paper;
        g.fill(p);
        g.restore();
        g.save();
        g.clip(p);
        if (tx) g.drawImage(tx, (n * 47) % 180, (n * 61) % 220, 180, 220, -pw / 2, -ph / 2, pw, ph);
        g.restore();
        g.lineWidth = t.fs * 0.13;
        g.strokeStyle = l.color;
        g.strokeText(ch, 0, t.fs * 0.03);
        g.fillStyle = ink;
        g.fillText(ch, 0, t.fs * 0.03);
        g.restore();
      });
    });
    return;
  }
  const lx = al === 'left' ? -t.w / 2 : al === 'right' ? t.w / 2 : 0;
  if (l.bg === 'card') {
    // tarjeta tipo nota/app: blanca, redondeada, con sombra y tres puntitos
    const cw = Math.max(t.w, W * 0.62) + t.fs * 2.4;
    const ch = t.h + t.fs * 3;
    g.save();
    shade(g, 'rgba(0,0,0,0.18)', t.fs * 0.9, t.fs * 0.25);
    g.fillStyle = l.bgColor;
    g.beginPath();
    g.roundRect(-cw / 2, -ch / 2, cw, ch, t.fs * 0.9);
    g.fill();
    g.restore();
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, k) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(-cw / 2 + t.fs * (0.9 + k * 0.55), -ch / 2 + t.fs * 0.8, t.fs * 0.17, 0, Math.PI * 2);
      g.fill();
    });
  }
  if (l.bg === 'tag') drawTag(g, l, t);
  // Primero todos los fondos y después las letras: así una línea no tapa a la otra.
  if (l.bg === 'pill' || l.bg === 'box')
    t.lines.forEach((ln, i) => {
      if (!ln || !seen[i]) return;
      const y = top + (i + 0.5) * t.lh;
      const mw = g.measureText(ln).width;
      const pad = t.fs * 0.3;
      const bx = (al === 'left' ? lx : al === 'right' ? lx - mw : -mw / 2) - pad;
      const bh = t.fs * 1.08;
      g.fillStyle = l.bgColor;
      g.beginPath();
      g.roundRect(bx, y - bh / 2, mw + pad * 2, bh, l.bg === 'pill' ? t.fs * 0.4 : 0);
      g.fill();
    });
  seen.forEach((ln, i) => {
    if (!ln) return;
    const y = top + (i + 0.5) * t.lh + (l.bg === 'card' ? t.fs * 0.4 : 0);
    // Letra por letra: la línea empieza donde va a quedar, no se corre mientras se escribe.
    const full = chars < 1 ? g.measureText(t.lines[i]).width : 0;
    if (chars < 1) g.textAlign = 'left';
    const x = chars < 1 ? (al === 'left' ? lx : al === 'right' ? lx - full : -full / 2) : lx;
    if (l.outline) {
      g.lineWidth = t.fs * 0.16;
      g.strokeStyle = l.outColor ?? '#000';
      g.strokeText(ln, x, y);
    }
    if (l.shadow) shade(g, 'rgba(0,0,0,0.6)', t.fs * 0.2, t.fs * 0.05);
    g.fillStyle = l.color;
    g.fillText(ln, x, y);
    g.shadowColor = 'transparent';
  });
}

/** Momento del video: `t` segundos de `dur`. */
export type Clock = { t: number; dur: number };
function drawLayer(g: CanvasRenderingContext2D, l: Layer, W: number, H: number, getImg: GetImg, edit = false, clock?: Clock) {
  const pose = clock && l.fx ? poseAt(l.fx, clock.t - (l.fx.at ?? 0), clock.dur - clock.t, l.type === 'text' ? l.text.length : 0, seedOf(l.id)) : undefined;
  if (pose === null) return;
  g.save();
  g.translate((l.x / 100) * W, (l.y / 100) * H);
  if (pose) {
    g.translate(pose.x * W, pose.y * W);
    g.rotate(pose.r);
  }
  g.rotate((l.rot * Math.PI) / 180);
  if (pose) {
    g.scale(pose.sx, pose.sy);
    g.globalAlpha = pose.a;
    if (pose.show < 1) {
      const b = boundsOf(g, l, W, getImg);
      g.beginPath();
      g.rect(-b.w * 0.55, -H, b.w * 1.1 * pose.show, H * 2);
      g.clip();
    }
  }
  if (l.type === 'img') drawImg(g, l, W, getImg, edit);
  else if (l.type === 'shape') drawShape(g, l, W);
  else drawText(g, l, W, pose?.chars);
  g.restore();
}

/** Dibuja solo las capas (sin fondo): sirve para poner títulos con tu estilo encima de un video. */
export function renderLayers(g: CanvasRenderingContext2D, layers: Layer[], W: number, H: number, getImg: GetImg) {
  for (const l of order(layers)) drawLayer(g, l, W, H, getImg);
}

/** Copia desenfocada de la foto que llena el cuadro. Se reduce y se amplía porque Safari no siempre admite `filter` en canvas. */
const blurs = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();
function drawBlurFill(g: CanvasRenderingContext2D, im: HTMLImageElement, W: number, H: number, src: CanvasImageSource = im, mark = '') {
  const mine = blurs.get(im) ?? new Map<string, HTMLCanvasElement>();
  blurs.set(im, mine);
  const key = `${W}x${H}${mark}`;
  let ready = mine.get(key);
  if (!ready) {
    const made = makeBlur(im, W, H, src);
    if (!made) return;
    ready = made;
    if (mine.size > 4) mine.clear();
    mine.set(key, ready);
  }
  g.save();
  g.imageSmoothingQuality = 'high';
  g.drawImage(ready, 0, 0, W, H);
  g.restore();
}
function makeBlur(im: HTMLImageElement, W: number, H: number, src: CanvasImageSource): HTMLCanvasElement | null {
  let c = document.createElement('canvas');
  c.width = Math.round(W / 4);
  c.height = Math.round(H / 4);
  let q = c.getContext('2d');
  if (!q) return null;
  q.imageSmoothingQuality = 'high';
  const k = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight) * 1.08;
  const w = im.naturalWidth * k;
  const h = im.naturalHeight * k;
  q.drawImage(src, (c.width - w) / 2, (c.height - h) / 2, w, h);
  const step = (cw: number, ch: number) => {
    const n = document.createElement('canvas');
    n.width = Math.max(1, Math.round(cw));
    n.height = Math.max(1, Math.round(ch));
    q = n.getContext('2d');
    if (!q) return;
    q.imageSmoothingQuality = 'high';
    q.drawImage(c, 0, 0, n.width, n.height);
    c = n;
  };
  for (const d of [8, 16, 32, 64, 32, 16, 8, 4]) step(W / d, H / d);
  return c;
}

/** Ancho (en % del lienzo) para que la foto llene todo el cuadro, o quepa entera. */
export function fitWidth(im: HTMLImageElement, W: number, H: number, mode: 'cover' | 'whole'): number {
  const full = (100 * im.naturalWidth * H) / (im.naturalHeight * W); // ancho cuando el alto queda justo
  return mode === 'cover' ? Math.max(100, full) : Math.min(100, full);
}
/** Llena el cuadro solo si se recorta muy poco (hasta 8 %); si no, la foto va completa. */
export function autoFit(im: HTMLImageElement, W: number, H: number): 'cover' | 'whole' {
  const a = im.naturalWidth / im.naturalHeight;
  const b = W / H;
  return Math.min(a / b, b / a) >= 0.92 ? 'cover' : 'whole';
}
/** Foto sin fondo y sin la original debajo: no lleva relleno desenfocado. */
const isolated = (s: Slide, l: ImgL) =>
  l.fileId !== l.origId && !s.layers.some((x) => x.type === 'img' && x.fileId === l.origId);

/** Ajusta una foto (y su recorte de «Texto detrás de mí») al cuadro. */
export function fitPhoto(s: Slide, l: ImgL, W: number, H: number, fit: Fit, getImg: GetImg): Slide {
  const im = getImg(l.fileId);
  if (!im) return s;
  const mode = fit === 'auto' ? autoFit(im, W, H) : fit;
  const w = fitWidth(im, W, H, mode);
  const alone = isolated(s, l);
  const same = (x: Layer) => x.id === l.id || (!alone && x.type === 'img' && x.origId === l.origId && x.w === l.w && x.x === l.x && x.y === l.y);
  const layers = s.layers.map((x) => (same(x) ? ({ ...x, w, x: 50, y: 50, rot: 0, fit } as Layer) : x));
  const needsFill = mode === 'whole' && !alone && l.frame !== 'polaroid';
  return { ...s, layers, bg: needsFill ? { ...s.bg, kind: 'img', fileId: l.origId, fit: 'blur' } : s.bg };
}

/** Al cambiar de tamaño, vuelve a ajustar las fotos que ocupaban el cuadro. Los stickers y fotos pequeñas no se tocan. */
export function refitSlide(s: Slide, from: SizeKey, to: SizeKey, getImg: GetImg): Slide {
  const a = SIZES[from];
  const b = SIZES[to];
  let out = s;
  for (const l of s.layers) {
    if (l.type !== 'img' || l.frame === 'polaroid' || l.shape === 'phone') continue;
    const im = getImg(l.fileId);
    if (!im) continue;
    const hPct = (l.w * a.w * im.naturalHeight) / (im.naturalWidth * a.h);
    if (!l.fit && (isolated(s, l) || (l.w < 98 && hPct < 98))) continue;
    const now = out.layers.find((x) => x.id === l.id) as ImgL;
    if (now.w !== l.w || now.x !== l.x || now.y !== l.y) continue; // ya se ajustó junto con su original
    out = fitPhoto(out, now, b.w, b.h, l.fit ?? 'auto', getImg);
  }
  return out;
}

/** Fondos de los estilos Marcador, Degradado y Guía. A lo ancho empatan: el carrusel sigue sin cortes. */
function drawScene(g: CanvasRenderingContext2D, kind: 'tapete' | 'aurora' | 'burbujas', bg: Bg, W: number, H: number) {
  g.save();
  if (kind === 'tapete') {
    // Mesa de corte: rayas finas cada 54 y gruesas cada 216 (5 y 20 veces justas en 1080).
    for (const [n, w, a] of [[54, 1.6, 0.16], [216, 3.4, 0.42]]) {
      g.strokeStyle = `rgba(255,255,255,${a})`;
      g.lineWidth = w;
      g.beginPath();
      for (let x = 0; x <= W; x += n) { g.moveTo(x, 0); g.lineTo(x, H); }
      for (let y = n / 2; y < H; y += n) { g.moveTo(0, y); g.lineTo(W, y); }
      g.stroke();
    }
    g.restore();
    return;
  }
  const blob = (x: number, y: number, r: number, color: string, a: number) => {
    for (const k of [-1, 0, 1]) {
      const cx = (x + k) * W;
      if (cx + r * W < 0 || cx - r * W > W) continue;
      const q = g.createRadialGradient(cx, y * H, 0, cx, y * H, r * W);
      // Varias paradas: así el borde se difumina sin que se note el círculo.
      for (const [s, m] of [[0, 1], [0.25, 0.86], [0.5, 0.5], [0.75, 0.16], [1, 0]]) q.addColorStop(s, rgba(color, a * m));
      g.fillStyle = q;
      g.fillRect(cx - r * W, y * H - r * W, r * W * 2, r * W * 2);
    }
  };
  if (kind === 'aurora') {
    blob(0.06, 0.1, 0.62, bg.color2, 0.95);
    blob(0.86, 0.22, 0.52, '#FFE58A', 0.85);
    blob(0.12, 0.8, 0.5, '#CDF0A6', 0.85);
    blob(0.84, 0.92, 0.6, bg.color2, 0.9);
    g.restore();
    return;
  }
  blob(0.5, 0.42, 0.75, '#FFFFFF', 0.75);
  blob(0.02, 0.02, 0.5, bg.color2, 0.7);
  blob(0.5, 1.02, 0.7, bg.color2, 0.8);
  for (const [x, y, r] of [[0.0, 0.3, 0.085], [0.93, 0.08, 0.06], [0.07, 0.74, 0.05], [0.95, 0.6, 0.045], [0.9, 0.93, 0.095], [0.1, 0.95, 0.07], [0.09, 0.09, 0.035], [0.97, 0.42, 0.028], [0.05, 0.56, 0.024]]) for (const k of [-1, 0, 1]) {
    const [cx, cy, R] = [(x + k) * W, y * H, r * W];
    if (cx + R < 0 || cx - R > W) continue;
    const q = g.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
    q.addColorStop(0, 'rgba(255,255,255,.75)');
    q.addColorStop(0.55, rgba(bg.color2, 0.16));
    q.addColorStop(0.88, rgba(bg.color2, 0.5));
    q.addColorStop(1, 'rgba(255,255,255,.9)');
    g.fillStyle = q;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.92)';
    g.beginPath();
    g.ellipse(cx - R * 0.38, cy - R * 0.45, R * 0.24, R * 0.13, -0.7, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawBg(g: CanvasRenderingContext2D, bg: Bg, W: number, H: number, getImg: GetImg, clock?: Clock, edit = false) {
  g.fillStyle = bg.color;
  if (bg.kind === 'grad') {
    const gr = bg.dir === 'h' ? g.createLinearGradient(0, 0, W, 0) : g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, bg.color);
    gr.addColorStop(1, bg.color2);
    g.fillStyle = gr;
  }
  g.fillRect(0, 0, W, H);
  const im = bg.kind === 'img' ? getImg(bg.fileId) : undefined;
  const photo = im && tuned(im, bg.adj, edit ? 1300 : 3000);
  const mark = im && bg.adj && photo !== im ? JSON.stringify(bg.adj) : '';
  if (im && bg.fit === 'blur') drawBlurFill(g, im, W, H, photo, mark);
  else if (im) {
    const whole = bg.fit === 'whole';
    if (whole) drawBlurFill(g, im, W, H, photo, mark);
    const k = (whole ? Math.min : Math.max)(W / im.naturalWidth, H / im.naturalHeight) * bg.zoom * (clock && bg.move ? 1 + 0.14 * (bg.move === 'in' ? clock.t / clock.dur : 1 - clock.t / clock.dur) : 1);
    const w = im.naturalWidth * k;
    const h = im.naturalHeight * k;
    g.drawImage(photo ?? im, (W - w) / 2 + (bg.ox / 100) * W, (H - h) / 2 + (bg.oy / 100) * H, w, h);
  }
  if (im && bg.dim) {
    g.fillStyle = `rgba(8,18,32,${Math.min(80, bg.dim) / 100})`;
    g.fillRect(0, 0, W, H);
  }
  if (im && bg.fade) {
    const f = g.createLinearGradient(0, H * 0.42, 0, H);
    ([[0, 0], [0.3, 0.42], [0.58, 0.82], [1, 0.97]] as const).forEach(([p, a]) => f.addColorStop(p, rgba(bg.fade!, a)));
    g.fillStyle = f;
    g.fillRect(0, H * 0.42, W, H * 0.58);
  }
  const drawn = isTexture(bg.pattern) ? bg.pattern : null;
  if (bg.pattern === 'tapete' || bg.pattern === 'aurora' || bg.pattern === 'burbujas') drawScene(g, bg.pattern, bg, W, H);
  else if (bg.pattern === 'paper' || drawn) {
    const tx = drawn ? texture(drawn, bg.color, bg.color2) : paperTex();
    g.save();
    g.imageSmoothingQuality = 'high';
    // En vertical el papel se repite en espejo para que no se note la unión.
    if (tx) for (let y = 0, k = 0; y < H; y += W * 1.25, k++) {
      g.save();
      g.translate(0, k % 2 ? y + W * 1.25 : y);
      if (k % 2) g.scale(1, -1);
      g.drawImage(tx, 0, 0, W, W * 1.25);
      g.restore();
    }
    g.restore();
  } else if (bg.pattern) {
    // 54 px cabe justo 20 veces en el ancho: el dibujo sigue igual al pasar de diapositiva.
    const n = 54;
    g.save();
    g.fillStyle = g.strokeStyle = 'rgba(18,26,62,.13)';
    g.lineWidth = 2;
    g.beginPath();
    if (bg.pattern === 'dots') for (let y = n / 2; y < H; y += n) for (let x = n / 2; x < W; x += n) { g.moveTo(x + 4, y); g.arc(x, y, 4, 0, Math.PI * 2); }
    else {
      for (let y = n; y < H; y += n) { g.moveTo(0, y); g.lineTo(W, y); }
      if (bg.pattern === 'grid') for (let x = 0; x <= W; x += n) { g.moveTo(x, 0); g.lineTo(x, H); }
    }
    if (bg.pattern === 'dots') g.fill();
    else g.stroke();
    g.restore();
  }
}

/** Todos los elementos del carrusel en el orden en que se dibujan, con la diapositiva donde viven. */
export type Placed = { l: Layer; j: number };
export function stack(d: Doc): Placed[] {
  const all = d.slides.flatMap((s, j) => s.layers.map((l) => ({ l, j })));
  const out = all.map((p, i) => ({ p, i })).sort((a, b) => (a.p.l.z ?? 0) - (b.p.l.z ?? 0) || a.i - b.i).map((x) => x.p);
  d.slides.forEach((s, j) => {
    if (!s.layers.some((l) => l.type === 'img' && l.cut) || !s.layers.some((l) => l.type === 'text' && l.behind)) return;
    const back = out.filter((p) => p.j === j && p.l.type === 'text' && p.l.behind);
    back.forEach((p) => out.splice(out.indexOf(p), 1));
    out.splice(out.findIndex((p) => p.j === j && p.l.type === 'img' && p.l.cut), 0, ...back);
  });
  return out;
}
/** Deja escrito el orden actual en cada elemento, para poder moverlos entre diapositivas sin que cambie. */
export function fixOrder(d: Doc, list: Placed[] = stack(d)): Doc {
  const z = new Map(list.map((p, i) => [p.l.id, i]));
  return { ...d, slides: d.slides.map((s) => ({ ...s, layers: s.layers.map((l) => ({ ...l, z: z.get(l.id) ?? 0 }) as Layer) })) };
}
let ruler: CanvasRenderingContext2D | null = null;
export function measureCtx(): CanvasRenderingContext2D {
  ruler ??= document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
  return ruler;
}
/** Elementos que se ven en la diapositiva `i`, contando los que vienen de las de al lado. */
export function visibleOn(d: Doc, i: number, getImg: GetImg, list: Placed[] = stack(d)): Placed[] {
  const { w: W } = SIZES[d.size];
  return list.filter(({ l, j }) => {
    if (j === i) return true;
    const b = boundsOf(measureCtx(), l, W, getImg);
    const reach = Math.hypot(b.w, b.h) / 2 + W * 0.05;
    const x = (l.x / 100) * W + (j - i) * W;
    return x + reach > 0 && x - reach < W;
  });
}
/** Dibuja la diapositiva `i`. La vista previa y la descarga usan esta misma función. */
export function renderSlideOf(g: CanvasRenderingContext2D, d: Doc, i: number, getImg: GetImg, edit = false, list = visibleOn(d, i, getImg), clock?: Clock) {
  const { w: W, h: H } = SIZES[d.size];
  drawBg(g, d.slides[i].bg, W, H, getImg, clock, edit);
  for (const { l, j } of list) {
    g.save();
    g.translate((j - i) * W, 0);
    drawLayer(g, l, W, H, getImg, edit, clock);
    g.restore();
  }
}

/** Color de letra que se lee en ese punto del diseño: mira lo que ya está dibujado ahí. */
export function inkAt(d: Doc, i: number, at: { x: number; y: number; w: number; r: number }, getImg: GetImg): string {
  const { w: W, h: H } = SIZES[d.size];
  const c = document.createElement('canvas');
  c.width = Math.round(W / 6);
  c.height = Math.round(H / 6);
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return '#14110E';
  g.scale(1 / 6, 1 / 6);
  // Sin los textos: lo que importa es lo de atrás.
  renderSlideOf(g, { ...d, slides: d.slides.map((s) => ({ ...s, layers: s.layers.filter((l) => l.type !== 'text') })) }, i, getImg);
  const w = Math.max(4, Math.min(c.width, (at.w / 100) * c.width * 0.8));
  const h = Math.max(4, Math.min(c.height, w * at.r));
  const x = Math.max(0, Math.min(c.width - w, (at.x / 100) * c.width - w / 2));
  const y = Math.max(0, Math.min(c.height - h, (at.y / 100) * c.height - h / 2));
  const px = g.getImageData(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h)).data;
  let sum = 0;
  for (let k = 0; k < px.length; k += 4) sum += 0.3 * px[k] + 0.59 * px[k + 1] + 0.11 * px[k + 2];
  return sum / (px.length / 4) > 128 ? '#14110E' : '#FFFFFF';
}

// ---------- Movimiento ----------
export const moves = (d: Doc) => d.slides.some((s) => (s.bg.kind === 'img' && s.bg.move) || s.layers.some((l) => l.fx));
/** Cuánto dura una diapositiva como video: lo que elegiste, o lo que necesita para que todo entre y se lea. */
export function secsOf(s: Slide): number {
  if (s.secs) return s.secs;
  const last = Math.max(0, ...s.layers.map((l) => (l.fx ? (l.fx.at ?? 0) + inLen(l.fx, l.type === 'text' ? l.text.length : 0) : 0)));
  return Math.min(15, Math.max(5, Math.ceil(last + 3)));
}
/** Anima toda una diapositiva: primero la foto, después los textos de arriba a abajo y al final los stickers. */
export function animate(s: Slide, style: FxStyle, W: number, H: number, getImg: GetImg): Slide {
  const kind = (l: Layer): 'text' | 'sticker' | 'photo' => (l.type === 'text' ? 'text' : l.type === 'img' && !isSticker(l.fileId) ? 'photo' : 'sticker');
  const big = (l: Layer) => {
    if (l.type === 'text') return false;
    const b = boundsOf(measureCtx(), l, W, getImg);
    // La foto principal está desde el primer cuadro: es lo que se ve en la miniatura.
    return b.w >= W * 0.7 && b.h >= H * 0.4;
  };
  const rank = { photo: 0, text: 1, sticker: 2 };
  const seq = s.layers.filter((l) => !big(l)).sort((a, b) => rank[kind(a)] - rank[kind(b)] || a.y - b.y);
  const at = new Map<string, Fx>();
  const spot = new Map<string, Fx>();
  let t = 0.15;
  let n = 0;
  for (const l of seq) {
    // Foto y figura recortada son dos capas en el mismo lugar: entran juntas.
    const key = l.type === 'img' ? `${l.origId}|${l.x}|${l.y}|${l.w}` : l.id;
    const fx = spot.get(key) ?? { ...styleFx(style, kind(l), n++), at: Math.round(t * 100) / 100 };
    if (!spot.has(key)) t += kind(l) === 'sticker' ? 0.18 : 0.35;
    spot.set(key, fx);
    at.set(l.id, fx);
  }
  return { ...s, layers: s.layers.map((l) => ({ ...l, fx: at.get(l.id) }) as Layer) };
}

// ---------- Imágenes y letras ----------
export function makeImgCache() {
  const imgs = new Map<string, HTMLImageElement>();
  const loading = new Map<string, Promise<HTMLImageElement | null>>();
  const load = (id: string): Promise<HTMLImageElement | null> => {
    if (!id) return Promise.resolve(null);
    let p = loading.get(id);
    if (!p) {
      p = (async () => {
        // Si la copia del dispositivo está dañada, se baja otra vez de tu nube.
        for (const fresh of [false, true]) {
          const f = await fetchFile(id, fresh).catch(() => null);
          if (!f) continue;
          const im = new Image();
          im.src = URL.createObjectURL(f.blob);
          try {
            await im.decode();
          } catch {
            URL.revokeObjectURL(im.src);
            continue;
          }
          imgs.set(id, im);
          return im;
        }
        loading.delete(id);
        return null;
      })();
      loading.set(id, p);
    }
    return p;
  };
  const forget = (id: string) => {
    imgs.delete(id);
    loading.delete(id);
  };
  const get: GetImg = (id) => imgs.get(id);
  return { load, get, forget, imgs };
}
export type ImgCache = ReturnType<typeof makeImgCache>;

export function slideImgIds(s: Slide): string[] {
  const ids = new Set<string>();
  if (s.bg.kind === 'img' && s.bg.fileId) ids.add(s.bg.fileId);
  for (const l of s.layers) if (l.type === 'img' && l.fileId) ids.add(l.fileId);
  return [...ids];
}
/** Trae las letras que usa el diseño antes de dibujarlo: sin esto el canvas usa una de respaldo. */
export async function loadDocFonts(d: Doc): Promise<void> {
  const used = new Map<string, string>();
  for (const s of d.slides) for (const l of s.layers) if (l.type === 'text') used.set(l.font, (used.get(l.font) ?? '') + l.text);
  await Promise.all([...used].map(async ([key, text]) => {
    if (key.startsWith('custom:') && !CUSTOM_FONTS[key]) {
      const f = await fetchFile(key.slice(7)).catch(() => null);
      if (f) await registerCustomFont(f.id, f.name, f.blob).catch(() => undefined);
    }
    const f = fontOf(key);
    await Promise.race([document.fonts?.load(`${f.weight} 40px ${f.css}`, text || 'A').catch(() => []), new Promise((r) => setTimeout(r, 6000))]);
  }));
}
export async function loadDocAll(d: Doc, cache: ImgCache): Promise<void> {
  await Promise.all([loadDocFonts(d), ...d.slides.flatMap(slideImgIds).map(cache.load)]);
}

export async function renderBlob(d: Doc, i: number, cache: ImgCache, type: 'image/png' | 'image/jpeg' = 'image/png', scale = 1): Promise<Blob> {
  const { w: W, h: H } = SIZES[d.size];
  await loadDocAll(d, cache);
  const c = document.createElement('canvas');
  c.width = W * scale;
  c.height = H * scale;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.imageSmoothingQuality = 'high';
  g.setTransform(scale, 0, 0, scale, 0, 0);
  renderSlideOf(g, d, i, cache.get);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo crear la imagen.'))), type, 0.95));
}

export async function renderFiles(d: Doc, base: string, cache: ImgCache, which: number[] = d.slides.map((_, i) => i), type: 'image/png' | 'image/jpeg' = 'image/png', scale = 1): Promise<File[]> {
  const out: File[] = [];
  // De una en una: varias a la vez llenan la memoria del teléfono.
  for (const i of which) out.push(new File([await renderBlob(d, i, cache, type, scale)], `${which.length > 1 ? `${base}-${String(i + 1).padStart(2, '0')}` : base}.${type === 'image/png' ? 'png' : 'jpg'}`, { type }));
  return out;
}
/** Guarda con la hoja de compartir (iPhone/iPad). Hay que llamarla directo desde el toque, con las imágenes ya hechas. */
export async function shareFiles(fs: File[]): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const touch = window.matchMedia?.('(pointer: coarse)').matches;
  if (touch && nav.canShare && nav.canShare({ files: fs })) {
    try {
      await nav.share({ files: fs });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  fs.forEach((f, i) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    setTimeout(() => a.click(), i * 400);
  });
  return 'downloaded';
}
export const exportPngs = async (d: Doc, base: string, cache: ImgCache, which?: number[]) => shareFiles(await renderFiles(d, base, cache, which));
