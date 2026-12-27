// De qué habla cada post, y qué fondos y stickers le van. Reglas fijas: sin IA ni costo.
import type { Bg } from './design';
import { SHEETS } from './sheetTopics';

export type Topic = 'g' | 't' | 'p' | 'd' | 'b' | 'f' | 'e' | 'v' | 'c' | 'h' | 'm' | 'a' | 'r' | 'n' | 'o';
export type Texture = 'luces' | 'malla' | 'cuadros' | 'billete' | 'marmol' | 'seda' | 'pista' | 'olas' | 'vichy' | 'ventana' | 'lino' | 'petalos' | 'corazones' | 'nieve' | 'hojas';
type Spec = { label: string; re: RegExp; art: RegExp; tex: Texture; /** Cuartos de la casa que le van. */ rooms: string[]; /** Pares de color: claros primero, uno oscuro al final. */ colors: [string, string][] };

/** `re` lee el texto del post; `art` lee el nombre del sticker o del fondo (los de Dailin están en español e inglés). */
export const TOPICS: Record<Topic, Spec> = {
  g: { label: 'Grabar', re: /\b(grab\S*|c[aá]mara|lente|tr[ií]pode|tomas?|micr[oó]fono|audio|podcast|film\S*|record\S*|shoot\S*|detr[aá]s de c[aá]mara)\b/gi, art: /camera|camara|tripod|microphone|microfono|lapel|film|polaro|instant|aro-de-luz|podcast|fotogra|videogra|creadora|capture/, tex: 'luces', rooms: ['sala', 'cuarto', 'comedor'], colors: [['#FBE3EC', '#F5A9C6'], ['#E8EEF9', '#A9C0EA'], ['#2A2140', '#C86A9A']] },
  t: { label: 'Tech y edición', re: /\b(app|apps|aplicaci[oó]n\S*|edit\S*|edits|capcut|canva|\bia\b|\bai\b|prompt|laptop|ipad|iphone|tel[eé]fono|celular|phone|pantalla|software|digital|web|link|portafolio|portfolio|algoritmo|herramienta\S*|tools?)\b/gi, art: /laptop|phone|telefono|tablet|tableta|cursor|upload|headphone|gamep|disenador|tienda-en-linea|redes|click/, tex: 'malla', rooms: ['biblioteca', 'comedor', 'sala'], colors: [['#E9F0FF', '#9DB8F2'], ['#F1ECFB', '#B9A4E6'], ['#141B34', '#5B7BE0']] },
  p: { label: 'Plan y organización', re: /\b(plan\S*|organiz\S*|calendario|agenda|semana|semanal|lista|checklist|pasos?|metas?|objetivos?|ideas?|guion|guiones|script|contrato\S*|derechos|acuerdo|briefs?|marcas?|cliente\S*|brands?|ins y outs|reset)\b/gi, art: /calendar|agenda|lista|plan|notebook|book|idea|checkmark|objetivo|lapiz|copywriter|asistente|paper-plane/, tex: 'cuadros', rooms: ['biblioteca', 'comedor', 'sala'], colors: [['#FFFDF7', '#F2C9D8'], ['#EEF4EC', '#A9C7A4'], ['#23304F', '#8FB0E0']] },
  d: { label: 'Dinero y negocio', re: /\b(cobr\S*|pag[aoó]\w*|dinero|money|d[oó]lar\S*|dolares|tarifa\S*|precio\S*|ingres\S*|ganar|factura\S*|negocio\S*|business|vend\S*|ventas?|presupuesto)\b/gi, art: /growth|small-business|megafono|cohete|due(n|ñ)|fundador|emprendedora|money/, tex: 'billete', rooms: ['biblioteca', 'comedor', 'sala'], colors: [['#EFF4E8', '#8FB08A'], ['#FBF3DF', '#D9B25F'], ['#1E3A2E', '#7FB594']] },
  b: { label: 'Belleza', re: /\b(skin\s?care|piel|acn[eé]|crema\S*|serum|s[eé]rum|gel|toner|espuma|foam|limpiador\S*|maquillaje|makeup|labial\S*|curology|cerave|belleza|beauty|glow|textura|ba[ñn]o|parches|mascarilla|cleanser|moisturizer|ointment)\b/gi, art: /maquillista|unas|skincare|lipstick|serum|cream/, tex: 'marmol', rooms: ['bano', 'cuarto'], colors: [['#FBEFEA', '#EBB8AE'], ['#EAF3EE', '#A7CDBB'], ['#5A2E3A', '#E3A6B4']] },
  f: { label: 'Perfumes', re: /\b(perfum\S*|fragan\S*|fragranc\S*|aroma\S*|huel\S*|oler|gucci|daisy|very sexy|spritz|colonia|notas? de)\b/gi, art: /perfume|fragranc/, tex: 'seda', rooms: ['cuarto', 'entrada', 'sala'], colors: [['#F9E7EE', '#E29AB8'], ['#FBF0DC', '#E3BE79'], ['#4A1730', '#D9729C']] },
  e: { label: 'Fitness', re: /\b(gym|gimnasio|ejercicio\S*|entren\S*|fitness|workout|pesas|yoga|pilates|caminar|m[uú]scul\S*|self love gym)\b/gi, art: /fitness|dumbbell|pesa|yoga|roller|skate|batido|sneaker/, tex: 'pista', rooms: ['terraza', 'porche', 'sala'], colors: [['#EAF6F1', '#7CC7AC'], ['#FFF0E6', '#F5A06B'], ['#17313A', '#4FC1AF']] },
  v: { label: 'Viajes y salidas', re: /\b(viaj\S*|travel\S*|trip|avi[oó]n|aeropuerto|wynwood|miami|playa|beach|zoo|cuba|salida\S*|paseo|vacaciones|hotel|turis\S*|calle)\b/gi, art: /camper|train|sunshin|watermelon|sunglass|lodge|swan|flamingo|astronaut/, tex: 'olas', /** Hablar de salir con fotos de una casa no va. */ rooms: [], colors: [['#E4F3F8', '#7FC0DC'], ['#FFF1DC', '#F2B56B'], ['#123C55', '#58A9CC']] },
  c: { label: 'Café y comida', re: /\b(caf[eé]|coffee|matcha|comida|cocin\S*|receta\S*|desayuno|food|brownie\S*|postre\S*|dulce de leche|brunch)\b/gi, art: /coffee|cafe|mug|boba|-tea-|teacup|cocoa|coco|pizza|pepperoni|avocado|strawberry|cerezas|chef|panadero|batido|cinnamon/, tex: 'vichy', rooms: ['cocina', 'desayunador', 'comedor'], colors: [['#FFF8EE', '#D9A77A'], ['#F3F6E6', '#A8BF7A'], ['#4A2C20', '#D99A6C']] },
  h: { label: 'Casa y rutina', re: /\b(casa|hogar|home|rutina|routine|ma[ñn]ana|noche|cuarto|sala|limpi\S*|orden\S*|domingo|cozy|vela\S*|descans\S*|diario|diaries)\b/gi, art: /potted|succul|velas|limpieza|interiores|lava-lam|vinyl|terracotta|cactus|cac-|con-libro/, tex: 'ventana', rooms: ['sala', 'cuarto', 'lavanderia'], colors: [['#F7F0E6', '#D8C2A4'], ['#EDF1F6', '#B4C5D8'], ['#3B332C', '#BFA27F']] },
  m: { label: 'Moda', re: /\b(outfit\S*|ropa|moda|fashion|vestid\S*|look del|zapatos|bolso|cartera|style)\b/gi, art: /boutique|high-top|sneaker|mitt|sunglass|estilista|salon/, tex: 'lino', rooms: ['entrada', 'cuarto'], colors: [['#F3EEE7', '#C9B8A3'], ['#F7E6E6', '#D99BA0'], ['#2B2624', '#B79C84']] },
  a: { label: 'Flores', re: /\b(flor|flores|floral|bloom|magnolia|rosas|tulipan\S*|primavera|spring|jard[ií]n)\b/gi, art: /flor|daisy|rose|butterfly|mariposa|bouquet|floral/, tex: 'petalos', rooms: ['terraza', 'desayunador', 'sala'], colors: [['#FDF1F4', '#F0A9BE'], ['#F1F6EC', '#A9C894'], ['#4B2440', '#DE8FB4']] },
  r: { label: 'Regalos y amor', re: /\b(regal\S*|gift\S*|san valent[ií]n|valentine\S*|amor|love|cumplea[ñn]os|birthday|sorpresa|card)\b/gi, art: /heart|corazon|gift|love|lazo|teddy|envelope|birthday/, tex: 'corazones', rooms: ['sala', 'desayunador'], colors: [['#FFECEF', '#F28CA6'], ['#FFF5EF', '#EFA58E'], ['#5C1330', '#F07A9B']] },
  n: { label: 'Navidad e invierno', re: /\b(navid\S*|christmas|xmas|invierno|winter|nieve|a[ñn]o nuevo|new year|diciembre|fiestas)\b/gi, art: /christ|santa|snow|reindeer|ginger|candy-c|striped-candy|holly|wreath|penguin|polar-bear|-elf-|bauble|hearth|stocking|poins|orna|fawn|merry|golden-(bell|star)|crystal|decorated-pot|plaid-gift|blue-scarf|vintage-black|mouse-candy|puppy-green|red-knit/, tex: 'nieve', rooms: ['sala', 'cocina', 'comedor'], colors: [['#E3ECF4', '#9DBBD3'], ['#F6E7E4', '#CF6B66'], ['#1D3B33', '#E8F1EC']] },
  o: { label: 'Otoño', re: /\b(oto[ñn]o|autumn|fall season|halloween|calabaza\S*|pumpkin|octubre|noviembre)\b/gi, art: /ghost|pumpkin|mushro|fox|autumn|otono|leaf/, tex: 'hojas', rooms: ['sala', 'cocina', 'biblioteca'], colors: [['#FBF0E1', '#D98F4E'], ['#F3E9DC', '#A9743F'], ['#40241A', '#D07A3A']] }
};
export const TOPIC_IDS = Object.keys(TOPICS) as Topic[];
const isTopic = (c: string): c is Topic => c in TOPICS;

const hits = (re: RegExp, t: string) => (t.match(re) ?? []).length;
const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** De qué habla: el tema principal primero. `head` (título y gancho) pesa más que el resto. */
export function topicsOf(head: string, body = ''): Topic[] {
  const [a, b] = [plain(head), plain(body)];
  // «UGC» sale en casi todos los posts: solo decide si no hay otro tema.
  const ugc = /\b(ugc|creador\w*|creator)\b/i.test(`${a} ${b}`) ? 0.5 : 0;
  return TOPIC_IDS.map((k) => ({ k, s: hits(TOPICS[k].re, a) * 3 + Math.min(6, hits(TOPICS[k].re, b)) + (k === 'g' ? ugc : 0) })).filter((x) => x.s > 0).sort((x, y) => y.s - x.s).map((x) => x.k);
}

/** Un número fijo para cada texto: el mismo post siempre sale igual y el siguiente sale distinto. */
export function seedOf(t: string): number {
  let h = 2166136261;
  for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}
export const shuffled = <T,>(xs: T[], key: (x: T) => string, seed: number): T[] => xs.map((x) => ({ x, k: seedOf(`${seed}${key(x)}`) })).sort((a, b) => a.k - b.k).map((y) => y.x);

// ---------- Qué es cada sticker ----------
const HAND = 'dc_art_topics_v1';
/** Los temas que Dailin puso a mano mandan sobre todo lo demás. */
export function handTopics(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(HAND) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}
export const keepHand = (m: Record<string, string>) => {
  memo = null;
  try {
    localStorage.setItem(HAND, JSON.stringify(m));
  } catch { /* sin almacenamiento */ }
};

type Cut = { ratio: number; cut: string; tags: string };
let pages: Cut[][] | null = null;
const readPages = () => (pages ??= SHEETS.map((s) => s.split(' ').map((x) => {
  const m = /^(\d+)([_!]?)([a-z]+)$/.exec(x);
  return { ratio: Number(m?.[1] ?? 100), cut: m?.[2] === '_' ? 'bajo' : m?.[2] === '!' ? 'corte' : '', tags: m?.[3] ?? 'x' };
})));
type Mine = { id: string; ratio: number; cut: string };
/** Une una hoja subida con una conocida, sticker por sticker y en orden. Devuelve null si no se parece a ninguna. */
export function matchSheet(mine: Mine[]): Map<string, string> | null {
  let best: { cost: number; out: Map<string, string> } | null = null;
  for (const page of readPages()) {
    const [n, m] = [mine.length, page.length];
    // Que sobre uno mío cuesta más que falte uno de la hoja: puede haber quitado algunos.
    const [MINE, PAGE] = [1, 0.3];
    const pair = (a: Mine, b: Cut) => Math.min(2, Math.abs(Math.log(a.ratio / b.ratio)) * 4) + (a.cut === b.cut ? 0 : 0.4);
    const C = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i ? i * MINE : j * PAGE)));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) C[i][j] = Math.min(C[i - 1][j] + MINE, C[i][j - 1] + PAGE, C[i - 1][j - 1] + pair(mine[i - 1], page[j - 1]));
    const cost = C[n][m] / n;
    if (cost > 0.36 || (best && best.cost <= cost)) continue;
    const out = new Map<string, string>();
    for (let i = n, j = m; i && j;) {
      const p = pair(mine[i - 1], page[j - 1]);
      if (Math.abs(C[i][j] - C[i - 1][j - 1] - p) < 1e-9) {
        if (p < 0.5) out.set(mine[i - 1].id, page[j - 1].tags);
        i--;
        j--;
      } else if (Math.abs(C[i][j] - C[i - 1][j] - MINE) < 1e-9) i--;
      else j--;
    }
    best = { cost, out };
  }
  return best && best.out.size >= 4 ? best.out : null;
}
const SHEET_ID = /recortes__hoja-([a-z0-9]+)-(\d+)-r(\d+)(?:-(bajo|corte))?\./;
let memo: { key: string; tags: Map<string, string> } | null = null;
/** Temas de cada sticker o fondo (letras). `y`: sale una persona. `x`: solo a mano. */
export function artTopics(list: { id: string }[]): Map<string, string> {
  const key = `${list.length}|${list[0]?.id ?? ''}|${list[list.length - 1]?.id ?? ''}`;
  if (memo?.key === key) return memo.tags;
  const tags = new Map<string, string>();
  const sheets = new Map<string, (Mine & { n: number })[]>();
  for (const { id } of list) {
    const m = SHEET_ID.exec(id);
    if (m) sheets.set(m[1], [...(sheets.get(m[1]) ?? []), { id, n: Number(m[2]), ratio: Number(m[3]), cut: m[4] ?? '' }]);
    else {
      const t = TOPIC_IDS.filter((k) => TOPICS[k].art.test(id)).join('') + (/^stk:(avatar|creadora)__/.test(id) ? 'y' : '');
      if (t) tags.set(id, t);
    }
  }
  for (const s of sheets.values()) matchSheet(s.sort((a, b) => a.n - b.n))?.forEach((t, id) => tags.set(id, t));
  for (const [id, t] of Object.entries(handTopics())) tags.set(id, t);
  memo = { key, tags };
  return tags;
}
export const topicList = (tags: string | undefined): Topic[] => [...(tags ?? '')].filter(isTopic);

// ---------- Fondos ----------
const SEASON = () => ['invierno', 'invierno', 'primavera', 'primavera', 'primavera', 'verano', 'verano', 'verano', 'otono', 'otono', 'otono', 'invierno'][new Date().getMonth()];
/** Habla de su propio espacio: una casa que no es la suya no puede salir de fondo. */
const OWN_PLACE = /\b(mi|mis|este es mi|my) (casa|cuarto|ba[ñn]o|estudio|sala|cocina|vanity|espacio|rinc[oó]n|setup|home|room|bathroom|studio)\b/i;
/** Fotos de fondo para un post sin fotos propias: las que ella puso en ese tema. Los cuartos de casas solo salen si el post habla de la casa. */
export function sceneFor(head: string, body: string, fondos: { id: string }[]): string[] {
  if (!fondos.length || OWN_PLACE.test(plain(`${head} ${body}`))) return [];
  const topics = topicsOf(head, body);
  const main = topics[0] ?? 'h';
  const seed = seedOf(head);
  const by = handTopics();
  const hand = shuffled(fondos.filter((x) => by[x.id]?.includes(main)), (x) => x.id, seed);
  if (main !== 'h') return hand.map((x) => x.id).slice(0, 6);
  const now = SEASON();
  const ok = [now, ...['primavera', 'verano'].filter((s) => s !== now)];
  const houses = fondos.flatMap((x) => {
    const m = /^fdo:casa-([a-z]+)_*-?([a-z]+)/.exec(x.id.replace('__', '-'));
    if (!m || by[x.id]) return [];
    const [s, r] = [ok.indexOf(m[1]), TOPICS[main].rooms.indexOf(m[2])];
    return s < 0 || r < 0 ? [] : [{ x, s }];
  });
  const near = shuffled(houses.filter((h) => h.s === 0), (h) => h.x.id, seed);
  const rest = shuffled(houses.filter((h) => h.s > 0), (h) => h.x.id, seed);
  return [...new Set([...hand, ...[...near, ...rest].map((h) => h.x)].map((x) => x.id))].slice(0, 6);
}
/** Todos los fondos de fotos que van con un tema, primero los de esta estación. */
export function backsFor(topic: Topic, fondos: { id: string }[]): string[] {
  const hand = handTopics();
  const at = (id: string) => {
    const m = /^fdo:casa-([a-z]+)_*-?([a-z]+)/.exec(id.replace('__', '-'));
    return m && TOPICS[topic].rooms.includes(m[2]) ? 1 + ['invierno', 'primavera', 'verano', 'otono'].filter((s) => s !== SEASON()).indexOf(m[1]) : -1;
  };
  return fondos.map((x) => ({ id: x.id, r: hand[x.id] ? (hand[x.id].includes(topic) ? -0.5 : -1) : at(x.id) })).filter((x) => x.r !== -1).sort((a, b) => a.r - b.r).map((x) => x.id).slice(0, 12);
}
/** Le pone a los fondos lisos el dibujo de su tema. No cambia colores, fotos ni papeles. */
export const withTexture = (bg: Bg, topic: Topic): Bg => (bg.kind === 'img' || bg.pattern ? bg : { ...bg, pattern: TOPICS[topic].tex === 'cuadros' ? 'grid' : TOPICS[topic].tex });
