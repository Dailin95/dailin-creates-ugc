import { SALE } from './edicion';
/** Todo lo que se ajusta del portafolio además de los textos: portada, títulos de sección, orden y colores. */
export type Layer = 'back' | 'mid' | 'front';
export type ElKind = 'texto' | 'nota' | 'etiqueta' | 'forma' | 'imagen';
export type HeroEl = {
  id: string;
  kind: ElKind;
  /** Texto en español y en inglés. Sin inglés se usa el español. */
  es: string;
  en: string;
  path: string;
  shape: string;
  font: string;
  color: string;
  bg: string;
  /** Centro del elemento, en % de la caja de la foto (así queda en el mismo lugar en teléfono y computadora). */
  x: number;
  y: number;
  /** % del ancho de la caja: alto de letra en textos, ancho en formas e imágenes. */
  size: number;
  rot: number;
  op: number;
  layer: Layer;
};
export type Two = { es: string; en: string };
export const HERO_PARTS = ['kicker', 'chips', 'headline', 'button', 'socials', 'email'] as const;
export type HeroPart = (typeof HERO_PARTS)[number];
export type ShelfTag = 'ia' | 'propia' | '';
/** Un producto de la portada «Estante»: al tocarlo, el teléfono enseña `media` (foto o video de una muestra). */
export type ShelfItem = { id: string; path: string; media: string; es: string; en: string; /** Aviso que sale en el teléfono: hecho con IA, muestra propia sin pago de la marca, o ninguno. */ tag: ShelfTag; /** Alto, en % del teléfono. */ size: number };
/** Mini tag de la portada: un cursor con su etiqueta, una pastilla o una cajita. */
export const TAG_SHAPES = { cursor: 'Flechita izquierda', cursor2: 'Flechita derecha', pildora: 'Pastilla', caja: 'Cajita' } as const;
export type TagShape = keyof typeof TAG_SHAPES;
/** Un mini tag, sin lugar todavía: así vive en «Mis tags». */
export type Tag = { id: string; es: string; en: string; shape: TagShape; bg: string; /** Vacío = claro u oscuro, el que se lea sobre su fondo. */ color: string; /** 100 = tamaño normal. */ size: number; rot: number };
/** En la portada: centro, en % de la caja del teléfono y los productos. */
/** Lugar en la computadora (`x`, `y`) y, si es otro, en el teléfono (`p`). */
export type HeroTag = Tag & { x: number; y: number; p?: { x: number; y: number } };
/** En una sección: centro, en % de esa sección. */
export type Spot = { at: Block; x: number; y: number };
/** `p` es su lugar en el teléfono; `w`, el de iPad y computadora, si se movió allí. */
export type SiteTag = Tag & { p: Spot; w?: Spot };
export const MAX_SITE_TAGS = 30;
export const TAG_ARROW = 'M3 2.5 21 10.4 12.9 13 9.8 21Z';
export const MAX_TAGS = 10;
/** Van en el hueco entre el nombre y los productos, sin tapar ninguno. */
export const DEFAULT_TAGS: HeroTag[] = SALE ? [] : [
  { id: 'tag-skin', es: 'Skincare', en: 'Skincare', shape: 'cursor2', bg: '#FF7DB8', color: '', p: { x: 14, y: 17 }, x: 13, y: 24, size: 100, rot: -6 },
  { id: 'tag-tech', es: 'Tech y apps', en: 'Tech & apps', shape: 'cursor', bg: '#F6D66B', color: '', p: { x: 86, y: 12 }, x: 87, y: 20, size: 100, rot: 5 },
  { id: 'tag-lang', es: 'ES + EN', en: 'ES + EN', shape: 'pildora', bg: '#F9F7F2', color: '', p: { x: 90, y: 42 }, x: 85, y: 35, size: 90, rot: -4 }
];
export const newTag = (shape: TagShape): HeroTag => ({ id: Math.random().toString(36).slice(2, 10), es: 'Escribe aquí', en: '', shape, bg: '#FF8A5C', color: '', x: 18, y: 32, size: 100, rot: 0 });
export type HeroCfg = {
  /** clasica = nombre y foto recortada; estante = teléfono al centro con productos que se tocan. */
  style: 'clasica' | 'estante';
  shelf: ShelfItem[];
  /** Mini tags de la portada «Estante». */
  tags: HeroTag[];
  bg: string;
  nameColor: string;
  nameSize: number;
  nameOp: number;
  photoSize: number;
  photoX: number;
  photoY: number;
  photoOp: number;
  photoBack: boolean;
  btnColor: string;
  hide: HeroPart[];
  chips: Two[];
  button: Two;
  els: HeroEl[];
};
const shelf = (n: string) => `site/estante/${n}`;
/** Productos reales de Dailin, con sus propios clips y fotos. No son colaboraciones pagadas: el aviso «Muestra propia» no se quita. */
export const DEFAULT_SHELF: ShelfItem[] = SALE ? [] : [
  { id: 'cerave', path: shelf('cerave.webp'), media: shelf('cerave-foto.webp'), es: 'CeraVe · Healing Ointment', en: 'CeraVe · Healing Ointment', tag: 'propia', size: 46 },
  { id: 'gel', path: shelf('gel.webp'), media: shelf('gel-reel.mp4'), es: 'Curology · Gel humectante', en: 'Curology · Gel Moisturizer', tag: 'propia', size: 62 },
  { id: 'parches', path: shelf('parches-caja.webp'), media: shelf('parches-reel.mp4'), es: 'Curology · Parches holográficos', en: 'Curology · Holographic Patches', tag: 'propia', size: 48 },
  { id: 'sundae', path: shelf('sundae.webp'), media: shelf('sundae-reel.mp4'), es: 'Sundae · Espuma de ducha', en: 'Sundae · Whipped Shower Foam', tag: 'propia', size: 70 },
  { id: 'daisy', path: shelf('daisy.webp'), media: shelf('daisy-reel.mp4'), es: 'Marc Jacobs · Daisy', en: 'Marc Jacobs · Daisy', tag: 'propia', size: 42 }
];
/** Colores de cada estilo: al cambiar de estilo se ponen los suyos para que todo se lea. */
export const HERO_LOOK = {
  clasica: { bg: '#E3E6DA', nameColor: '#33452F', btnColor: '#34432F', nameSize: 87 },
  estante: { bg: '#3B73BD', nameColor: '#FFFFFF', btnColor: '#1F4379', nameSize: 100 }
} as const;
/** El resto de la página acompaña a la portada: color de acento (cinta, títulos, contacto) y fondo del pie. */
export const PAGE_LOOK = { clasica: { accent: '#33452F', foot: '#E3E6DA' }, estante: { accent: '#1F4379', foot: '#DCE8F6' } } as const;
/** Colores con los que espera la página mientras llega lo publicado. */
export type WaitLook = { bg: string; accent: string; foot: string; shelf: boolean };
/** Para quien entra por primera vez: los de la portada publicada hoy. Si cambia de estilo, cambiar aquí y en `index.html`. */
export const FIRST_LOOK: WaitLook = SALE ? { bg: HERO_LOOK.clasica.bg, ...PAGE_LOOK.clasica, shelf: false } : { bg: HERO_LOOK.estante.bg, ...PAGE_LOOK.estante, shelf: true };
const LOOK_KEY = 'pf-look';
const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
export function lastLook(): WaitLook {
  try {
    const o = JSON.parse(localStorage.getItem(LOOK_KEY) ?? '') as Partial<WaitLook>;
    if (isHex(o.bg) && isHex(o.accent) && isHex(o.foot)) return { bg: o.bg, accent: o.accent, foot: o.foot, shelf: o.shelf === true };
  } catch { /* primera visita o sin almacenamiento */ }
  return FIRST_LOOK;
}
export function keepLook(l: WaitLook) {
  try { localStorage.setItem(LOOK_KEY, JSON.stringify(l)); } catch { /* sin almacenamiento */ }
}
/** Al cambiar de portada cambia el acento, salvo que Dailin haya elegido uno propio. */
export const accentFor = (from: HeroCfg['style'], to: HeroCfg['style'], now: string): string => (from !== to && now.toLowerCase() === PAGE_LOOK[from].accent.toLowerCase() ? PAGE_LOOK[to].accent : now);
export const EMPTY_HERO: HeroCfg = {
  style: 'clasica', shelf: [], tags: DEFAULT_TAGS,
  bg: '#E3E6DA', nameColor: '#33452F', nameSize: 100, nameOp: 100, photoSize: 100, photoX: 0, photoY: 0, photoOp: 100, photoBack: false, btnColor: '#34432F', hide: [],
  chips: [{ es: 'UGC', en: 'UGC' }, { es: 'Contenido', en: 'Content Creation' }, { es: 'Storytelling', en: 'Brand Storytelling' }],
  button: { es: 'Mira mi trabajo', en: 'Explore my work' },
  els: []
};

export const BLOCKS = ['marquee', 'areas', 'work', 'tech', 'photos', 'web', 'ai', 'create', 'services', 'process', 'about', 'picks', 'contact'] as const;
export type Block = (typeof BLOCKS)[number];
/** Letra del portafolio: `dis` = títulos, `acc` = remate en cursiva. `cartel` es el estilo de Dailin: título gigante en mayúsculas con el remate en cursiva fina. */
export const TYPES = {
  cartel: { name: 'Cartel', dis: "'Barlow Condensed','Oswald',sans-serif", acc: "'Instrument Serif',Georgia,serif", up: true, weight: 900, space: '-.005em', hero: 1.36 },
  recta: { name: 'Recta', dis: "'Inter Tight','DM Sans',sans-serif", acc: "'Instrument Serif',Georgia,serif", up: false, weight: 700, space: '-.045em', hero: 1 },
  spartan: { name: 'Redonda', dis: "'League Spartan','DM Sans',sans-serif", acc: "'Instrument Serif',Georgia,serif", up: false, weight: 700, space: '-.045em', hero: 1.06 },
  editorial: { name: 'Editorial', dis: 'Fraunces,Georgia,serif', acc: 'Fraunces,Georgia,serif', up: false, weight: 500, space: '-.03em', hero: 1 }
} as const;
export type TypeKey = keyof typeof TYPES;
/** Variables de letra para el contenedor `.pfx`. */
export const typeVars = (k: TypeKey): Record<string, string | number> => {
  const t = TYPES[k];
  return { '--dis': t.dis, '--acc': t.acc, '--dw': t.weight, '--dls': t.space, '--dtt': t.up ? 'uppercase' : 'none', '--nk': t.hero };
};
export type SiteCfg = { /** Mini tags puestos en las secciones. */ tags: SiteTag[]; type: TypeKey; /** `pop`: la página sale de la portada (crema, azul claro, azul noche y rosa de acento); `clara`: un solo fondo. */ skin: 'pop' | 'clara'; paper: string; ink: string; accent: string; hide: Block[]; order: Block[]; texts: Record<string, Two> };
export const EMPTY_SITE: SiteCfg = { tags: [], type: 'cartel', skin: 'pop', paper: '#F9F7F2', ink: '#1B1B17', accent: '#33452F', hide: ['picks'], order: [...BLOCKS], texts: {} };

export const FONTS: Record<string, { name: string; css: string }> = {
  mano: { name: 'A mano', css: "'Homemade Apple','Caveat',cursive" },
  caveat: { name: 'Caveat', css: "'Caveat',cursive" },
  editorial: { name: 'Editorial', css: "Fraunces,Georgia,serif" },
  cursiva: { name: 'Editorial cursiva', css: "Fraunces,Georgia,serif" },
  simple: { name: 'Simple', css: "'DM Sans',system-ui,sans-serif" },
  gruesa: { name: 'Gruesa', css: "'Archivo Black','DM Sans',sans-serif" },
  alta: { name: 'Alta', css: "'Bebas Neue','DM Sans',sans-serif" },
  elegante: { name: 'Elegante', css: "'Playfair Display',Georgia,serif" },
  montserrat: { name: 'Montserrat', css: "Montserrat,'DM Sans',sans-serif" },
  oswald: { name: 'Oswald', css: "Oswald,'DM Sans',sans-serif" },
  spartan: { name: 'League Spartan', css: "'League Spartan','DM Sans',sans-serif" },
  syne: { name: 'Syne', css: "Syne,'DM Sans',sans-serif" },
  opensans: { name: 'Open Sans', css: "'Open Sans','DM Sans',sans-serif" },
  garamond: { name: 'Garamond', css: "'EB Garamond',Georgia,serif" }
};
/** Dibujos propios en una caja de 100 × 100. */
export const SHAPES: Record<string, { name: string; d: string; line?: boolean }> = {
  destello: { name: 'Destello', d: 'M50 2C53 32 68 47 98 50C68 53 53 68 50 98C47 68 32 53 2 50C32 47 47 32 50 2Z' },
  corazon: { name: 'Corazón', d: 'M50 90C18 66 6 48 6 32C6 17 17 8 29 8C39 8 46 14 50 23C54 14 61 8 71 8C83 8 94 17 94 32C94 48 82 66 50 90Z' },
  circulo: { name: 'Círculo', d: 'M50 3A47 47 0 1 1 49.9 3Z' },
  flor: { name: 'Flor', d: 'M50 38C40 8 60 8 50 38C71 14 85 28 62 50C85 72 71 86 50 62C60 92 40 92 50 62C29 86 15 72 38 50C15 28 29 14 50 38Z' },
  flecha: { name: 'Flecha', d: 'M8 26C30 70 58 80 90 62M68 52L91 61L78 84', line: true },
  onda: { name: 'Subrayado', d: 'M4 56C18 38 26 38 36 54S54 70 66 52S84 38 96 50', line: true },
  aro: { name: 'Aro a mano', d: 'M70 20C38 8 6 26 8 52C10 80 54 90 78 76C100 62 96 30 62 20C48 16 34 20 26 26', line: true }
};

export const KIND_NAME: Record<ElKind, string> = { texto: 'Texto', nota: 'Nota de papel', etiqueta: 'Etiqueta', forma: 'Dibujo', imagen: 'Imagen' };
export const LIMITS: Record<ElKind, [number, number]> = { texto: [3, 32], nota: [3, 14], etiqueta: [2.5, 12], forma: [4, 130], imagen: [8, 170] };

export function newEl(kind: ElKind, over: Partial<HeroEl> = {}): HeroEl {
  const base: HeroEl = { id: Math.random().toString(36).slice(2, 10), kind, es: '', en: '', path: '', shape: 'destello', font: 'editorial', color: '#33452F', bg: '#EFE9DD', x: 50, y: 30, size: 12, rot: 0, op: 100, layer: 'front' };
  const preset: Record<ElKind, Partial<HeroEl>> = {
    texto: { es: 'Tu texto', en: 'Your text', size: 10, font: 'cursiva' },
    nota: { es: 'UGC\nque\nconecta', en: 'UGC\nthat\nconnects', size: 6.4, font: 'mano', rot: -8, x: 12, y: 74 },
    etiqueta: { es: 'Español + English', en: 'Español + English', size: 4.4, font: 'simple', bg: '#F9F7F2', x: 24, y: 62 },
    forma: { size: 16, color: '#C9A24B', x: 88, y: 12 },
    imagen: { size: 40 }
  };
  return { ...base, ...preset[kind], ...over };
}

/* ——— Lectura segura: lo guardado puede venir incompleto. ——— */
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const num = (v: unknown, d: number, lo: number, hi: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const hex = (v: unknown, d: string): string => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
const two = (v: unknown, d: Two): Two => ({ es: str(obj(v).es, d.es), en: str(obj(v).en, d.en) });
const pick = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);

export function readHero(v: unknown): HeroCfg {
  const o = obj(v);
  const e = EMPTY_HERO;
  return {
    style: pick(o.style, ['clasica', 'estante'] as const, 'clasica'),
    shelf: (Array.isArray(o.shelf) ? o.shelf : []).slice(0, 8).map(obj).filter((r) => str(r.path) && str(r.media)).map((r, i) => ({ id: str(r.id, `p${i}`), path: str(r.path), media: str(r.media), es: str(r.es), en: str(r.en), tag: r.ai === true ? 'ia' as const : pick(r.tag, ['ia', 'propia', ''] as const, ''), size: num(r.size, 50, 15, 95) })),
    // Sin guardar todavía, salen los de inicio; una lista vacía es que Dailin los quitó.
    tags: Array.isArray(o.tags) ? o.tags.slice(0, MAX_TAGS).map((t, i) => ({ ...readTag(t, i), x: num(obj(t).x, 50, 0, 100), y: num(obj(t).y, 30, -45, 100), ...(obj(t).p ? { p: { x: num(obj(obj(t).p).x, 50, 0, 100), y: num(obj(obj(t).p).y, 30, -45, 100) } } : {}) })) : DEFAULT_TAGS,
    bg: hex(o.bg, e.bg),
    nameColor: hex(o.nameColor, e.nameColor),
    nameSize: num(o.nameSize, 100, 40, 125),
    nameOp: num(o.nameOp, 100, 0, 100),
    photoSize: num(o.photoSize, 100, 40, 150),
    photoX: num(o.photoX, 0, -60, 60),
    photoY: num(o.photoY, 0, -40, 60),
    photoOp: num(o.photoOp, 100, 0, 100),
    photoBack: o.photoBack === true,
    btnColor: hex(o.btnColor, e.btnColor),
    hide: Array.isArray(o.hide) ? HERO_PARTS.filter((p) => (o.hide as unknown[]).includes(p)) : [],
    chips: Array.isArray(o.chips) ? o.chips.slice(0, 3).map((c) => two(c, { es: '', en: '' })) : e.chips,
    button: two(o.button, e.button),
    els: Array.isArray(o.els)
      ? o.els.slice(0, 40).map((raw) => {
          const r = obj(raw);
          const kind = pick(r.kind, ['texto', 'nota', 'etiqueta', 'forma', 'imagen'] as const, 'texto');
          const d = newEl(kind);
          return {
            id: str(r.id, d.id), kind, es: str(r.es), en: str(r.en), path: str(r.path),
            shape: str(r.shape) in SHAPES ? str(r.shape) : d.shape, font: str(r.font) in FONTS ? str(r.font) : d.font,
            color: hex(r.color, d.color), bg: hex(r.bg, d.bg),
            x: num(r.x, d.x, -15, 115), y: num(r.y, d.y, -45, 110), size: num(r.size, d.size, ...LIMITS[kind]), rot: num(r.rot, 0, -180, 180), op: num(r.op, 100, 5, 100),
            layer: pick(r.layer, ['back', 'mid', 'front'] as const, 'front')
          };
        })
      : []
  };
}

export function readTag(v: unknown, i = 0): Tag {
  const r = obj(v);
  return { id: str(r.id, `t${i}`), es: str(r.es).slice(0, 40), en: str(r.en).slice(0, 40), shape: pick(r.shape, Object.keys(TAG_SHAPES) as TagShape[], 'pildora'), bg: hex(r.bg, '#F9F7F2'), color: hex(r.color, ''), size: num(r.size, 100, 60, 260), rot: num(r.rot, 0, -180, 180) };
}
function readSpot(v: unknown): Spot | undefined {
  const r = obj(v);
  return BLOCKS.includes(r.at as Block) ? { at: r.at as Block, x: num(r.x, 50, 0, 100), y: num(r.y, 50, 0, 100) } : undefined;
}
function readSiteTags(v: unknown): SiteTag[] {
  return (Array.isArray(v) ? v : []).slice(0, MAX_SITE_TAGS).flatMap((t, i) => {
    const p = readSpot(obj(t).p);
    const w = readSpot(obj(t).w);
    return p ? [{ ...readTag(t, i), p, ...(w ? { w } : {}) }] : [];
  });
}

export function readSite(v: unknown): SiteCfg {
  const o = obj(v);
  const order = (Array.isArray(o.order) ? o.order : []).filter((b, i, a): b is Block => BLOCKS.includes(b as Block) && a.indexOf(b) === i);
  // Una sección nueva que el orden guardado no conoce entra antes de Contacto, no al final.
  const missing = BLOCKS.filter((b) => !order.includes(b));
  const at = order.includes('contact') ? order.indexOf('contact') : order.length;
  const texts: Record<string, Two> = {};
  for (const [k, t] of Object.entries(obj(o.texts))) {
    const x = two(t, { es: '', en: '' });
    if (x.es || x.en) texts[k] = x;
  }
  return {
    type: pick(o.type, Object.keys(TYPES) as TypeKey[], 'cartel'),
    skin: o.skin === 'clara' ? 'clara' : 'pop',
    paper: hex(o.paper, EMPTY_SITE.paper), ink: hex(o.ink, EMPTY_SITE.ink), accent: hex(o.accent, EMPTY_SITE.accent),
    tags: readSiteTags(o.tags),
    hide: Array.isArray(o.hide) ? BLOCKS.filter((b) => (o.hide as unknown[]).includes(b)) : [],
    order: [...order.slice(0, at), ...missing, ...order.slice(at)],
    texts
  };
}

/** Contraste entre dos colores (WCAG). Menos de 4,5 cuesta leerlo. */
export function contrast(a: string, b: string): number {
  const lum = (h: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
export const onColor = (bg: string): string => (contrast('#F9F7F2', bg) >= contrast('#1B1B17', bg) ? '#F9F7F2' : '#1B1B17');
