// Tus estilos (Mi estilo / referencias de Pinterest) aplicados a los videos: subtítulos y titular del gancho.
// Sigue los Skills dc-theme-factory (paleta con roles en títulos, subtítulos y CTA), dc-frontend-design
// (jerarquía editorial) y la regla común de los Skills: 9:16 y textos dentro de la zona segura de Reels/TikTok.
import { LOOKS, brandText, renderLayers, withLook, type Brand, type Layer, type Look } from './design';
import { truckHeadline } from './truck';
import { starStamp } from './firma';
import { headClean, headTags, headTrio } from './estudio';
import { HEADLINE_SECS } from './autoedit';
import type { SubStyle } from './substyle';

/** Subtítulos con el estilo elegido. Zona segura vertical: entre 14 % y 76 % de alto. */
export function captionForLook(b: Brand): SubStyle {
  const base: SubStyle = { font: b.bodyFont, size: 5.4, x: 50, y: 72, layer: 'front', color: '#FFFFFF', hl: b.accent, bgMode: 'none', bgColor: '#000000', bgOp: 0, outline: false, shadow: true, upper: false, effect: 'pop' };
  switch (b.look) {
    case 'pop':
      return { ...base, font: b.titleFont, size: 5.8, hl: b.accent, effect: 'marker' };
    case 'feed':
      // Blanco, pequeño y sin caja: el producto es el que habla.
      return { ...base, font: 'intertexto', size: 4.6, y: 70, hl: '#FFFFFF', effect: 'fade' };
    case 'limpio':
      // Etiqueta blanca y la palabra que suena en rosa.
      return { ...base, font: 'intertight', size: 5.8, y: 69, color: b.ink, hl: b.accent, bgMode: 'pill', bgColor: '#FFFFFF', bgOp: 1, shadow: false, effect: 'marker' };
    case 'cursiva':
      return { ...base, font: b.titleFont, size: 5.2, y: 68, hl: '#FFC2DA', effect: 'cine' };
    case 'editorial':
      return { ...base, font: b.titleFont, bgMode: 'pill', bgColor: b.ink, bgOp: 0.9, shadow: false };
    case 'scrapbook':
      return { ...base, font: b.script, size: 7, color: '#1A1A1A', bgMode: 'box', bgColor: '#FFFFFF', bgOp: 0.95, shadow: false, effect: 'fade' };
    case 'butter':
      return { ...base, font: b.titleFont, size: 5.6, color: b.bg, bgMode: 'box', bgColor: b.ink, bgOp: 0.92, shadow: false, effect: 'fade' };
    case 'truck':
      return { ...base, font: b.titleFont, size: 8, color: '#FDF0E0', hl: b.accent, upper: true, effect: 'marker' };
    case 'recortes':
      return { ...base, font: b.titleFont, size: 5.8, color: '#FFFAF0', hl: '#F47CC0', effect: 'marker' };
    default:
      return { ...base, font: b.titleFont, bgMode: 'pill', bgColor: b.ink, bgOp: 0.78, shadow: false };
  }
}

/** Los estilos de referencia como botones de subtítulos en Montaje. */
export function lookCaptionPresets(b: Brand): { name: string; style: SubStyle }[] {
  return (Object.keys(LOOKS) as Look[]).map((k) => ({ name: LOOKS[k].label, style: captionForLook(withLook(b, k)) }));
}

const LABEL = { pop: '[ te cuento ]', scrapbook: 'nota para ti' };

/** Capas del titular: etiqueta arriba, gancho grande y estrellitas, dentro de la zona segura. */
export function headlineLayers(b: Brand, text: string): Layer[] {
  const t = text.trim();
  if (!t) return [];
  if (b.look === 'truck') return truckHeadline(b, t);
  if (b.look === 'feed') return headClean(b, t);
  if (b.look === 'limpio') return [...headTags(b, t), ...starStamp({ x: 89, y: 8, w: 11 })];
  if (b.look === 'cursiva') return [...headTrio(b, t), ...starStamp({ x: 89, y: 8, w: 11 })];
  const size = Math.max(8, Math.min(b.look === 'pop' ? 12 : 10.5, 12 - (t.length - 24) * 0.09));
  const layers: Layer[] = [
    brandText(b, 'title', t, { y: 31, size }, true)
  ];
  if (b.look === 'scrapbook') layers[0] = brandText(b, 'body', t, { y: 31, size: 7, rot: -2 }, true);
  // La etiqueta es parte del estilo solo en estos; en los demás el gancho va solo.
  if (b.look === 'pop' || b.look === 'scrapbook') layers.unshift(brandText(b, 'label', LABEL[b.look], { y: 19 }, true));
  if (b.look === 'pop' || b.look === 'scrapbook' || b.look === 'butter') {
    layers.push(brandText(b, 'deco', b.look === 'butter' ? '✦' : '★', { x: 14, y: 42, size: 4.5 }));
  }
  // Tu estrella, siempre arriba a la derecha del gancho.
  return [...layers, ...starStamp({ x: 86, y: 15, w: 15 })];
}

/** Titular fijo: pequeño, arriba y quieto todo el video, para no tapar el producto. Se va antes del cierre. */
export function drawFixedHeadline(g: CanvasRenderingContext2D, text: string, t: number, end: number, W: number, H: number, b: Brand) {
  const s = text.trim();
  if (!s || t >= end) return;
  const key = `fijo|${b.look}|${b.titleFont}|${b.accent}|${b.ink}|${b.textBg}|${s}`;
  let layers = cache.get(key);
  if (!layers) {
    layers = [brandText(b, 'title', s, { y: 18.5, x: 50, size: Math.max(4.4, 6.2 - Math.max(0, s.length - 26) * 0.045) * (b.look === 'truck' ? 1.4 : 1), align: 'center', rot: 0 }, true)];
    cache.set(key, layers);
  }
  g.save();
  g.globalAlpha = Math.min(1, t / 0.2, Math.max(0, (end - t) / 0.25));
  renderLayers(g, layers, W, H, noImg);
  g.restore();
}

const cache = new Map<string, Layer[]>();
const noImg = () => undefined;

/** Titular del gancho con tu estilo: entra con un pequeño zoom y se va con un fundido. */
export function drawLookHeadline(g: CanvasRenderingContext2D, text: string, t: number, W: number, H: number, b: Brand) {
  if (t >= HEADLINE_SECS || !text.trim()) return;
  const key = `${b.look}|${b.titleFont}|${b.bodyFont}|${b.accent}|${b.ink}|${b.star}|${text}`;
  let layers = cache.get(key);
  if (!layers) {
    layers = headlineLayers(b, text);
    cache.set(key, layers);
  }
  const fadeIn = Math.min(1, t / 0.25);
  const fadeOut = Math.min(1, Math.max(0, (HEADLINE_SECS - t) / 0.35));
  const k = 0.9 + 0.1 * (1 - Math.pow(1 - fadeIn, 3));
  g.save();
  g.globalAlpha *= Math.min(fadeIn, fadeOut);
  // Sombra ancha detrás del gancho: se lee aunque la toma sea clara.
  const s = g.createLinearGradient(0, H * 0.08, 0, H * 0.56);
  [[0, 0], [0.22, 0.25], [0.48, 0.42], [0.74, 0.25], [1, 0]].forEach(([p, a]) => s.addColorStop(p, `rgba(0,0,0,${a})`));
  g.fillStyle = s;
  g.fillRect(0, H * 0.08, W, H * 0.48);
  g.translate(W / 2, H * 0.3);
  g.scale(k, k);
  g.translate(-W / 2, -H * 0.3);
  renderLayers(g, layers, W, H, noImg);
  g.restore();
}
