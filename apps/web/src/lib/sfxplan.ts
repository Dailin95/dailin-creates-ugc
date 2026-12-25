/** Encuentra cada cosa que se mueve en un montaje y le pone su sonido. Los tiempos salen de las mismas fórmulas que dibujan. */
import { joined, type Kind } from './motion';
import { segLen, type Seg } from './segments';
import { inLen } from './fx';
import { HEADLINE_SECS } from './autoedit';
import { OUTRO, type Transition } from './vmotion';
import { isStep, type Layout } from './layouts';
import { demoRuns } from './demo';
import type { El } from './elements';
import type { SubStyle } from './substyle';
import type { Ev, SfxCfg } from './sfx';

type In = {
  items: { id: string; segs: Seg[]; kind: Kind }[];
  els: El[];
  headline: string;
  headHold: boolean;
  classic: boolean;
  trans: Transition;
  layout: Layout;
  outro: boolean;
  effect: SubStyle['effect'];
  /** Con voz encima los subtítulos son otros: los números salen de aquí. */
  voice: Seg[] | null;
  total: number;
};
const short = (s: string) => (s.length > 28 ? `${s.slice(0, 27).trim()}…` : s);
/** Mismos efectos en que `drawCaption` hace contar los números desde cero. */
const COUNTS = (e: SubStyle['effect']) => e !== 'demo' && e !== 'pila' && e !== 'cine' && e !== 'destacar';
const number = (t: string) => /(?:^|\s)\D{0,2}(\d+(?:[.,]\d+)?)/.exec(t)?.[1];

export function sfxEvents(o: In): Ev[] {
  const ev: Ev[] = [];
  const add = (id: string, at: number, what: string, kind: Ev['kind'], more?: Partial<Ev>) => {
    if (at < o.total - 0.03) ev.push({ id, at, what, kind, ...more });
  };
  const close = o.outro && o.total > OUTRO + 1;
  const end = o.total - (close ? OUTRO : 0);
  const head = o.headline.trim();
  if (head) {
    add('titulo', 0.25, `Entra el título «${short(head)}»`, 'titulo');
    const out = o.headHold ? end : HEADLINE_SECS;
    if (out < o.total || o.headHold) add('titulo-fuera', out - 0.2, 'Se va el título', 'aire');
  }
  // Tomas: transición, acercamiento y tarjetas que cambian con cada una.
  let at = 0;
  let n = 0;
  let step = 0;
  for (const it of o.items) {
    const kept = it.segs.filter((s) => s.keep);
    kept.forEach((s, k) => {
      const first = !k || !joined(kept[k - 1], s);
      const id = `${it.id}@${s.start.toFixed(2)}`;
      if (first) {
        const tr = s.trans ?? o.trans;
        if (n && tr !== 'none') add(`cambio-${id}`, at + 0.2, `Cambia a la toma ${n + 1}`, tr === 'zoom' ? 'zoom' : tr === 'blinds' ? 'tecla' : 'aire', tr === 'blinds' ? { n: 5, span: 0.35 } : undefined);
        else if ((o.layout === 'split' && it.kind === 'screen') || o.layout === 'product' || (o.layout === 'journal' && n)) add(`tarjeta-${id}`, at + 0.15, `Entra la tarjeta de la toma ${n + 1}`, 'aire');
        if (s.fx === 'punch' && !(o.layout === 'demo' && it.kind === 'screen')) {
          let dur = segLen(s);
          for (let q = k; q < kept.length - 1 && joined(kept[q], kept[q + 1]); q++) dur += segLen(kept[q + 1]);
          add(`zoom-${id}`, at + Math.min(0.5, dur * 0.25) + 0.08, `Zoom en la toma ${n + 1}`, 'zoom');
        }
        n++;
      }
      if (o.layout === 'data' && isStep(s.text)) add(`paso-${id}`, at + 0.05, `Cae el número ${++step}`, 'golpe');
      const num = !o.voice && !s.capOff && COUNTS(s.capFx ?? o.effect) ? number(s.text) : null;
      if (num && Number(num.replace(',', '.')) >= 2) add(`cuenta-${id}`, at, `El ${num} cuenta desde cero`, 'numero', { span: 0.6 });
      at += segLen(s);
    });
  }
  if (o.layout === 'demo')
    demoRuns(o.items).forEach((r, i) => {
      add(`iphone-${i}`, r.from + 0.12, 'Sube el iPhone', 'titulo');
      r.taps.forEach((p, k) => {
        // Dos toques seguidos comparten el mismo acercamiento.
        if (!k || p.at - r.taps[k - 1].at > 2) add(`acerca-${i}-${k}`, Math.max(r.from, p.at - 0.55), 'Se acerca al botón', 'zoom');
        add(`toque-${i}-${k}`, p.at, 'Tocas el botón', 'clic');
      });
    });
  if (o.voice && COUNTS(o.effect))
    for (const s of o.voice) {
      const num = number(s.text);
      if (num && Number(num.replace(',', '.')) >= 2) add(`cuenta-voz@${s.start.toFixed(2)}`, s.start, `El ${num} cuenta desde cero`, 'numero', { span: 0.6 });
    }
  for (const e of o.els) {
    const name = `«${short((e.kind === 'card' || e.kind === 'gfx' ? e.text?.trim().split('\n')[0] : '') || e.name)}»`;
    const chars = (e.text ?? '').trim().length;
    const secs = inLen({ in: e.anim, len: e.len }, e.kind === 'card' ? chars : 0);
    if (e.kind === 'card' && e.anim === 'type' && chars) add(e.id, e.from, `Se escribe ${name}`, 'tecla', { n: chars, span: secs });
    else if (e.anim === 'stamp' || e.anim === 'drop') add(e.id, e.from + secs * (e.anim === 'drop' ? 0.55 : 0.8), `Cae ${name}`, 'golpe');
    else add(e.id, e.from + (e.anim === 'none' ? 0 : Math.min(0.15, secs * 0.4)), `Aparece ${name}`, e.kind === 'sticker' ? 'pop' : 'aire');
    if (e.kind === 'gfx') inside(e, name, add);
    if (e.out !== 'none' && e.to < o.total - 0.05) add(`${e.id}-fuera`, e.to - 0.12, `Se va ${name}`, 'aire');
  }
  if (close) {
    add('cierre', end + 0.25, 'Entra tu usuario', 'aire');
    add('cierre-linea', end + 0.25 * OUTRO + 0.4, 'Se dibuja la línea', 'zoom');
    add('cierre-check', end + 0.55 * OUTRO + 0.25, 'Sale tu estrella', 'logro');
  }
  return ev;
}

/** Lo que se mueve dentro de cada gráfico animado (tiempos de lib/gfx.ts). */
function inside(e: El, name: string, add: (id: string, at: number, what: string, kind: Ev['kind'], more?: Partial<Ev>) => void) {
  const l = (e.text ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
  const dur = e.to - e.from;
  const go = (k: string, at: number, what: string, kind: Ev['kind']) => at < dur - 0.1 && add(`${e.id}-${k}`, e.from + at, what, kind);
  if (e.gfx === 'pasos') {
    const s = l.slice(0, 5);
    const each = Math.min(1.1, Math.max(0.35, (dur - 1.4) / s.length));
    s.forEach((x, i) => go(`p${i}`, 0.62 + i * each, `Se marca «${short(x)}»`, 'logro'));
  } else if (e.gfx === 'red') l.slice(1, 7).forEach((x, i) => go(`p${i}`, 0.85 + i * 0.18, `Sale «${short(x)}»`, 'pop'));
  else if (e.gfx === 'tablero') {
    const step = Math.max(0.9, (dur - 1.2) / 2.4);
    go('a', 1.05, `${name} avanza`, 'aire');
    go('b', 1.05 + step, `${name} avanza otra vez`, 'aire');
    go('c', 1.45 + step, `${name} queda hecho`, 'logro');
  } else if (e.gfx === 'menu') {
    const s = l.slice(1, 6);
    const each = Math.max(0.5, (dur - 0.7) / Math.max(1, s.length));
    for (let i = 1; i < s.length; i++) go(`p${i}`, 0.5 + i * each, `Pasa a «${short(s[i])}»`, 'clic');
  } else if (e.gfx === 'feed') {
    go('a', 0.75, 'Se jala la pantalla', 'aire');
    go('b', 2.15, 'Aparece tu post', 'golpe');
    go('c', 3.1, 'Se marca el corazón', 'pop');
  } else if (e.gfx === 'boton') go('a', Math.max(1.1, Math.min(1.7, dur * 0.5)), `Se toca ${name}`, 'clic');
}

/** Con lo que ella cambió y lo que puso a mano. */
export function chosen(ev: Ev[], c: SfxCfg): Ev[] {
  const mine: Ev[] = (c.extra ?? []).map((x) => ({ id: x.id, at: x.at, what: 'Puesto por ti', kind: x.kind, ...(x.kind === 'tecla' ? { n: 6, span: 0.5 } : x.kind === 'numero' ? { span: 0.6 } : {}) }));
  return [...ev, ...mine]
    .filter((e) => c.pick?.[e.id] !== 'none')
    .map((e) => {
      const k = c.pick?.[e.id] as Ev['kind'] | undefined;
      return k ? { ...e, kind: k } : e;
    });
}

/** Lugar de la parte emocional en el video final. `lost`: la frase ya no está en el video. */
export function calmSpan(lines: { from: number; to: number; text: string }[], calm: SfxCfg['calm']): { range: { from: number; to: number } | null; lost: boolean } {
  if (!calm?.from) return { range: null, lost: false };
  const a = lines.findIndex((l) => l.text === calm.from);
  const b = lines.map((l) => l.text).lastIndexOf(calm.to || calm.from);
  if (a < 0 || b < a) return { range: null, lost: true };
  return { range: { from: lines[a].from, to: lines[b].to }, lost: false };
}
