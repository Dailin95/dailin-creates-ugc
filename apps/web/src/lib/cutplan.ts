/**
 * Plan de cortes de un video sin voz: qué toma abre, en qué orden van, cuánto dura cada una y qué frase lleva encima.
 * Reglas fijas, sin IA ni costo:
 * - Cada frase es una idea completa. Si dura más que una toma, sigue escrita mientras cambian las imágenes.
 * - El titular va solo al inicio y el cierre va sin texto, para que nada se tape.
 * - Los cortes no duran todos lo mismo, y dos tomas parecidas no van seguidas.
 */
import type { Moment } from './bestshots';
import { readSecs, type Seg } from './segments';

export type Shot = { id: number; dur: number; m: Moment };
export type Cut = { id: number; seg: Seg };
export type Plan = { cuts: Cut[]; out: number[]; left: number; reused: number };

/** Palabras con las que sí puede empezar una frase nueva; nunca se deja una de estas al final. */
const JOIN = /^(y|e|o|u|pero|porque|que|hasta|para|cuando|donde|aunque|si|como|sin|con|de|en|and|but|because|so|when|where|to|with|or)$/i;
const START = /^(y|pero|porque|hasta|para|cuando|donde|aunque|mientras|sin|and|but|because|so|when|where)$/i;
const MAX = 10;
const words = (s: string) => s.split(/\s+/).filter(Boolean);
const bare = (w: string) => w.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

/** Parte una línea del guion en frases que se entienden solas. */
export function phrases(line: string): string[] {
  const w = words(line);
  if (w.length <= MAX) return w.length ? [w.join(' ')] : [];
  let best = -1;
  let top = -Infinity;
  for (let i = 3; i <= w.length - 3; i++) {
    const comma = /[,;:]$/.test(w[i - 1]);
    if (JOIN.test(bare(w[i - 1]))) continue;
    // Mejor después de una coma o antes de «pero», «porque»…; y cerca de la mitad.
    const s = (comma ? 4 : 0) + (START.test(bare(w[i])) ? 2.5 : 0) - (Math.abs(i - w.length / 2) / w.length) * 6;
    if (s > top) {
      top = s;
      best = i;
    }
  }
  if (best < 0) return [w.join(' ')];
  return [...phrases(w.slice(0, best).join(' ')), ...phrases(w.slice(best).join(' '))];
}

/** ¿El titular ya dice esta frase? */
function saidBy(head: string, p: string) {
  const h = new Set(words(head).map(bare));
  const w = words(p).map(bare).filter(Boolean);
  return w.length > 0 && w.filter((x) => h.has(x)).length / w.length >= 0.8;
}

/** Qué tan distintas se ven dos tomas (0 = iguales). */
export function apart(a: number[], b: number[]) {
  if (!a.length || a.length !== b.length) return 1;
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
}
const TWIN = 0.075;

/** El mejor tramo de `len` segundos que no pise lo que ya se usó de ese clip. */
export function windowOf(x: Shot, len: number, used: [number, number][]): [number, number] | null {
  const free: [number, number][] = [];
  let at = 0;
  for (const [a, b] of [...used].sort((p, q) => p[0] - q[0])) {
    if (a - at > 0) free.push([at, a]);
    at = Math.max(at, b);
  }
  if (x.dur > at) free.push([at, x.dur]);
  let best: [number, number] | null = null;
  let top = -1;
  for (const [a, b] of free) {
    if (b - a < len - 0.01) continue;
    const step = 0.1;
    for (let s = a; s <= b - len + 0.001; s += step) {
      const inside = x.m.at.filter((p) => p.t >= s - 0.01 && p.t <= s + len + 0.01);
      // El arranque y el final de un clip casi siempre traen el movimiento de tocar el botón.
      const rim = (s < 0.2 ? 0.05 : 0) + (x.dur - (s + len) < 0.2 ? 0.05 : 0);
      const v = (inside.length ? inside.reduce((q, p) => q + p.score, 0) / inside.length : 0.4) - rim;
      if (v > top) {
        top = v;
        best = [Math.round(s * 1000) / 1000, Math.round((s + len) * 1000) / 1000];
      }
    }
  }
  return best;
}

/** Orden: abre la más llamativa, cierra una quieta y las parecidas se separan. Con `free` falso se respeta tu orden. */
export function arrange(shots: Shot[], free: boolean): Shot[] {
  const rest = [...shots];
  if (!free || rest.length < 3) return rest;
  const pull = (x: Shot) => x.m.quality + 0.5 * x.m.color + (x.dur < 1.5 ? -0.3 : 0);
  const first = rest.reduce((a, b) => (pull(b) > pull(a) + 0.02 ? b : a));
  rest.splice(rest.indexOf(first), 1);
  const tail = rest.slice(-Math.max(1, Math.ceil(rest.length / 3)));
  const calm = (x: Shot) => x.m.quality - x.m.shake * 3 + (x.dur < 3 ? -0.4 : 0);
  const last = tail.reduce((a, b) => (calm(b) > calm(a) ? b : a));
  rest.splice(rest.indexOf(last), 1);
  const out = [first];
  while (rest.length) {
    const prev = out[out.length - 1];
    const k = rest.slice(0, 3).findIndex((x) => apart(x.m.sig, prev.m.sig) > TWIN);
    out.push(...rest.splice(k < 0 ? 0 : k, 1));
  }
  return [...out, last];
}

export function planCuts(all: Shot[], lines: string[], o: { headline: string; headSecs: number; outro: number; free: boolean }): Plan {
  const say = lines.flatMap(phrases).filter((p) => !saidBy(o.headline, p));
  type Slot = { text: string; want: number; k: number };
  const slots: Slot[] = [];
  if (o.headSecs > 0) slots.push({ text: '', want: o.headSecs, k: 1 });
  for (const text of say) slots.push({ text, want: readSecs(text), k: 1 });
  if (!say.length) {
    // Sin guion manda la imagen: un ritmo que respira en vez de cortes iguales.
    const beat = [1.7, 1.2, 1.2, 2.1, 1.4, 1.1, 1.8];
    const n = Math.max(1, all.length - (o.headSecs > 0 ? 3 : 1));
    for (let i = 0; i < Math.min(n, 14); i++) slots.push({ text: '', want: beat[i % beat.length], k: 1 });
  }
  slots.push({ text: '', want: o.outro, k: 1 });

  // Las frases largas llevan más de una toma, mientras alcancen.
  let spare = all.length - slots.length;
  while (spare > 0) {
    const s = slots.slice(0, -1).reduce<Slot | null>((a, b) => (b.want / b.k > (a ? a.want / a.k : 2.1) ? b : a), null);
    if (!s) break;
    s.k++;
    spare--;
  }
  // Sobran tomas: salen primero las repetidas y las de menos calidad.
  const worth = new Map(all.map((x) => [x.id, x.m.quality]));
  all.forEach((x, i) => {
    for (let j = 0; j < i; j++) if (apart(x.m.sig, all[j].m.sig) < TWIN * 0.6) worth.set(x.id, x.m.quality - 0.3);
  });
  const need = slots.reduce((a, s) => a + s.k, 0);
  const extra = [...all].sort((a, b) => worth.get(a.id)! - worth.get(b.id)!).slice(0, Math.max(0, all.length - need));
  const line = arrange(all.filter((x) => !extra.includes(x)), o.free);

  const used = new Map<number, [number, number][]>();
  const cuts: Cut[] = [];
  let reused = 0;
  let left = 0;
  let dry = false;
  const put = (x: Shot, len: number, text: string, cont: boolean) => {
    const mine = used.get(x.id) ?? [];
    const w = windowOf(x, len, mine);
    if (!w) return false;
    used.set(x.id, [...mine, w]);
    cuts.push({ id: x.id, seg: { start: w[0], end: w[1], text, keep: true, ...(cont ? { cont: true } : {}), ...(x.m.tone ? { tone: x.m.tone } : {}) } });
    return true;
  };
  // La última toma se guarda para el cierre: ahí va tu usuario y no debe haber una frase debajo.
  const closer = line.length > 1 ? line.pop()! : null;
  /** Otra parte de un clip ya usado, lejos de donde salió. */
  const again = (min: number): { x: Shot; room: number } | null => {
    const recent = new Set(cuts.slice(-3).map((c) => c.id));
    const c = all
      .filter((x) => !recent.has(x.id) && !line.includes(x) && x !== closer)
      .map((x) => {
        const mine = [...(used.get(x.id) ?? [])].sort((a, b) => a[0] - b[0]);
        let room = mine.length ? mine[0][0] : x.dur;
        mine.forEach((m, i) => { room = Math.max(room, (mine[i + 1]?.[0] ?? x.dur) - m[1]); });
        return { x, room };
      })
      .filter((c) => c.room >= min)
      .sort((a, b) => b.room + b.x.m.quality - (a.room + a.x.m.quality));
    return c[0] ?? null;
  };
  const total = slots.length;
  slots.forEach((s, si) => {
    const end = si === total - 1;
    // Una frase saltada en el centro rompe el sentido: desde la primera que no cabe, se deja para el final.
    if (s.text && dry) {
      left++;
      return;
    }
    let todo = s.want;
    const mark = cuts.length;
    let first = true;
    let turns = s.k;
    if (end && closer) {
      const len = Math.min(closer.dur, todo);
      if (put(closer, len, '', false)) todo -= len;
    }
    while (todo > 0.45) {
      // Quedan más frases que tomas: se vuelve a una parte distinta de un clip que ya salió.
      const slotsLeft = total - si - 1;
      const next = line.length > 0 && (first || line.length > slotsLeft - 1 || turns > 0) ? line.shift()! : null;
      let x = next;
      let cap = next?.dur ?? 0;
      if (!x) {
        const a = again(Math.min(1.1, todo));
        if (a) {
          x = a.x;
          cap = a.room;
          reused++;
        }
      }
      // Sin más tomas libres: la que está puesta dura más, si su clip da.
      const last = cuts[cuts.length - 1];
      if (!x && cuts.length > mark && last) {
        const y = all.find((q) => q.id === last.id)!;
        const had = last.seg.end - last.seg.start;
        const mine = used.get(y.id)!.filter((w) => w[0] !== last.seg.start);
        const w = [had + todo, had + todo * 0.6].map((l) => windowOf(y, l, mine)).find(Boolean);
        if (w) {
          used.set(y.id, [...mine, w]);
          last.seg = { ...last.seg, start: w[0], end: w[1] };
          todo -= w[1] - w[0] - had;
          if (todo < 0.45) break;
        }
      }
      // Antes que dejar una frase a medias en el centro, se usa la toma que sigue; lo que falte se queda al final.
      if (!x && line.length) {
        x = line.shift()!;
        cap = x.dur;
      }
      if (!x) break;
      turns = Math.max(1, turns);
      // Dentro de una frase el primer corte dura un poco más que el segundo.
      let len = turns > 1 ? (todo / turns) * 1.12 : todo;
      if (len > 3.4 && turns === 1 && todo > 3.6) len = todo * 0.55;
      len = Math.min(len, cap);
      // Nada de pedacitos: si lo que queda es muy corto, se lo queda esta toma o se suelta.
      if (todo - len < 0.8 && cap >= todo) len = todo;
      else if (todo - len > 0 && todo - len < 0.8 && len > 1.6) len -= 0.8 - (todo - len);
      if (!put(x, Math.max(0.3, len), first ? s.text : '', !first && Boolean(s.text))) break;
      todo -= len;
      first = false;
      turns--;
    }
    // Si no alcanzó el material para leerla completa, la frase se quita entera (y se avisa) en vez de pasar volando.
    if (s.text && (first || (todo > 0.45 && s.want - todo < s.want * 0.75))) {
      left++;
      dry = true;
      for (const c of cuts.splice(mark)) {
        const mine = used.get(c.id)!.filter((w) => w[0] !== c.seg.start);
        if (mine.length) used.set(c.id, mine);
        else used.delete(c.id);
      }
    }
  });
  // El cierre entra suave; lo demás, corte limpio.
  const z = cuts[cuts.length - 1];
  if (z && cuts.length > 2) z.seg.trans = 'fade';
  return { cuts, out: all.filter((x) => !used.has(x.id)).map((x) => x.id), left, reused };
}
