/**
 * Efectos de sonido hechos con código (ruido filtrado y tonos): sin archivos, licencias ni costo.
 * Regla de Dailin (shared/PLAN-Y-SONIDO.md): uno distinto en cada cosa que se mueve, ninguno en la parte emocional
 * y nunca encima de su voz. Todo se calcula sobre muestras, así que la vista previa y el video final suenan igual.
 */
export const RATE = 48000;
export type Sfx = 'titulo' | 'aire' | 'golpe' | 'pop' | 'clic' | 'tecla' | 'numero' | 'logro' | 'zoom';
export const SFX: { id: Sfx; label: string }[] = [
  { id: 'titulo', label: 'Aire que sube y golpe' },
  { id: 'aire', label: 'Soplo de aire' },
  { id: 'golpe', label: 'Golpe corto' },
  { id: 'pop', label: 'Pop' },
  { id: 'clic', label: 'Clic de mouse' },
  { id: 'tecla', label: 'Tecla por letra' },
  { id: 'numero', label: 'Tics y moneda' },
  { id: 'logro', label: 'Dos notas que suben' },
  { id: 'zoom', label: 'Aire corto y golpe suave' }
];
export const sfxLabel = (k: Sfx) => SFX.find((x) => x.id === k)?.label ?? k;

/** Algo que se mueve en el video. `n` y `span`: cuántas letras o tics salen y en cuántos segundos. */
export type Ev = { id: string; at: number; what: string; kind: Sfx; n?: number; span?: number };
type Range = { from: number; to: number };
export type SfxCfg = {
  on: boolean;
  /** Lo que ella cambió: otro sonido o ninguno. */
  pick?: Record<string, Sfx | 'none'>;
  /** Parte emocional: las frases donde empieza y donde termina. */
  calm?: { from: string; to: string } | null;
  /** Sonidos que puso a mano (un clic grabado dentro de la toma, por ejemplo). */
  extra?: { id: string; at: number; kind: Sfx }[];
  /** Decibeles que se bajó cada uno porque tapaba la voz. 99 = apagado. */
  trim?: Record<string, number>;
};
export const NEW_SFX: SfxCfg = { on: true };

type Sound = { data: Float32Array; /** Segundos que suena antes del momento exacto. */ lead: number };
const db = (x: number) => 10 ** (x / 20);
const len = (s: number) => new Float32Array(Math.max(1, Math.round(s * RATE)));

/** Azar fijo: el mismo sonido sale igual siempre. */
function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}
/** Suma ruido filtrado: `f` es la frecuencia y `a` el volumen en cada segundo. */
function noise(out: Float32Array, seed: number, f: (t: number) => number, q: number, a: (t: number) => number) {
  const r = rng(seed);
  let [lo, bp] = [0, 0];
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    // Filtro de estado: dos pasos por muestra para que las bandas agudas no se descontrolen.
    const k = 2 * Math.sin((Math.PI * Math.min(9000, f(t))) / (RATE * 2));
    const x = r();
    for (let s = 0; s < 2; s++) {
      lo += k * bp;
      bp += k * (x - lo - bp / q);
    }
    out[i] += bp * a(t) / q;
  }
}
function tone(out: Float32Array, f: (t: number) => number, a: (t: number) => number) {
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    ph += (2 * Math.PI * f(i / RATE)) / RATE;
    out[i] += Math.sin(ph) * a(i / RATE);
  }
}
/** Sube hasta `at` y baja con `fall`. */
const swell = (at: number, rise: number, fall: number, v = 1) => (t: number) => v * (t < at ? Math.exp(-(((at - t) / rise) ** 2) * 3) : Math.exp(-(t - at) / fall));
const hit = (at: number, fall: number, v = 1) => (t: number) => (t < at ? 0 : v * Math.min(1, (t - at) / 0.0008) * Math.exp(-(t - at) / fall));
/** Un poquito de eco de cuarto. */
function room(d: Float32Array): Float32Array {
  const out = len(d.length / RATE + 0.07);
  out.set(d);
  for (const [ms, v] of [[17, 0.2], [31, 0.13], [53, 0.08]]) {
    const n = Math.round((ms * RATE) / 1000);
    for (let i = 0; i < d.length && i + n < out.length; i++) out[i + n] += d[i] * v;
  }
  return out;
}
/** Quita los graves: las versiones cortas solo llevan agudos y ningún tono. */
function bright(d: Float32Array): Float32Array {
  const k = Math.exp((-2 * Math.PI * 1800) / RATE);
  for (let pass = 0; pass < 2; pass++) {
    let [x0, y] = [0, 0];
    for (let i = 0; i < d.length; i++) {
      const x = d[i];
      y = k * (y + x - x0);
      x0 = x;
      d[i] = y;
    }
  }
  return d;
}
function done(d: Float32Array): Float32Array {
  let m = 0;
  for (const x of d) m = Math.max(m, Math.abs(x));
  const edge = Math.min(96, d.length >> 2);
  for (let i = 0; i < d.length; i++) d[i] = (d[i] / (m || 1)) * Math.min(1, i / edge, (d.length - 1 - i) / edge);
  return d;
}

/** Crea un sonido con su pico en 1. `short`: la versión corta y aguda para encima de las palabras. `i`: número de letra o tic. */
export function makeSound(kind: Sfx, short: boolean, i = 0): Sound {
  const s = 11 + i;
  if (kind === 'clic' || kind === 'tecla') {
    const up = kind === 'tecla' ? Math.min(1.9, 1 + i * 0.045) : 1;
    const d = len(kind === 'clic' ? 0.11 : 0.035);
    noise(d, s, () => 2600 * up, 5, hit(0.001, 0.005));
    if (!short) noise(d, s + 3, () => 1300 * up, 6, hit(0.001, 0.007, 0.8));
    // Apretar y soltar.
    if (kind === 'clic') noise(d, s + 5, () => 3700, 5, hit(0.076, 0.004, 0.7));
    return { data: done(short ? bright(d) : d), lead: 0.001 };
  }
  if (short) {
    const lead = kind === 'aire' || kind === 'titulo' || kind === 'zoom' ? 0.05 : 0.002;
    const d = len(kind === 'aire' ? 0.13 : 0.1);
    if (kind === 'aire') noise(d, s, () => 5200, 1.2, swell(lead, 0.045, 0.025));
    if (kind === 'titulo') { noise(d, s, (t) => 3600 + t * 30000, 1.6, swell(lead, 0.04, 0.012)); noise(d, s + 1, () => 3000, 3, hit(lead, 0.006, 0.8)); }
    if (kind === 'zoom') noise(d, s, (t) => 7000 - t * 30000, 2, swell(lead, 0.03, 0.018));
    if (kind === 'golpe') { noise(d, s, () => 2900, 2, hit(lead, 0.012)); noise(d, s + 1, () => 6000, 2, hit(lead, 0.003)); }
    if (kind === 'pop') noise(d, s, (t) => 2600 + t * 70000, 4, hit(lead, 0.012));
    if (kind === 'numero') noise(d, s, () => 6800, 9, hit(lead, 0.02));
    if (kind === 'logro') { noise(d, s, () => 3200, 7, hit(lead, 0.008, 0.8)); noise(d, s + 1, () => 4800, 7, hit(0.055, 0.009)); }
    return { data: done(bright(d)), lead };
  }
  switch (kind) {
    case 'aire': {
      const d = len(0.4);
      noise(d, s, (t) => 480 + t * 1500, 1.1, swell(0.15, 0.13, 0.05, 0.9));
      noise(d, s + 1, () => 3800, 1, swell(0.22, 0.08, 0.05));
      return { data: done(room(d)), lead: 0.22 };
    }
    case 'titulo': {
      const d = len(0.5);
      noise(d, s, (t) => 500 * Math.exp(t * 8), 1.4, swell(0.24, 0.15, 0.02, 0.9));
      tone(d, (t) => 130 + 800 * Math.exp(-Math.max(0, t - 0.25) / 0.022), hit(0.25, 0.075));
      noise(d, s + 1, () => 3400, 2, hit(0.25, 0.006, 0.9));
      return { data: done(room(d)), lead: 0.25 };
    }
    case 'golpe': {
      const d = len(0.26);
      tone(d, (t) => 140 + 1050 * Math.exp(-t / 0.024), hit(0.002, 0.06));
      noise(d, s, () => 3600, 2, hit(0.002, 0.005, 0.9));
      return { data: done(room(d)), lead: 0.002 };
    }
    case 'pop': {
      const d = len(0.12);
      tone(d, (t) => 430 + Math.min(700, t * 13000), hit(0.002, 0.024));
      noise(d, s, () => 2800, 3, hit(0.002, 0.004, 0.4));
      return { data: done(room(d)), lead: 0.002 };
    }
    case 'zoom': {
      const d = len(0.3);
      noise(d, s, (t) => 900 + t * 14000, 1.3, swell(0.11, 0.07, 0.025));
      tone(d, (t) => 170 + 420 * Math.exp(-Math.max(0, t - 0.12) / 0.03), hit(0.12, 0.05, 0.45));
      return { data: done(room(d)), lead: 0.12 };
    }
    case 'numero': {
      const d = len(0.42);
      tone(d, () => 1318, (t) => hit(0.002, 0.06, 0.7)(t));
      tone(d, () => 1976, hit(0.075, 0.1));
      tone(d, () => 3952, hit(0.075, 0.05, 0.3));
      return { data: done(room(d)), lead: 0.002 };
    }
    default: {
      const d = len(0.46);
      tone(d, () => 784, hit(0.002, 0.07, 0.8));
      tone(d, () => 1175, hit(0.11, 0.11));
      tone(d, () => 2350, hit(0.11, 0.06, 0.25));
      return { data: done(room(d)), lead: 0.002 };
    }
  }
}

const STEP = 0.01;
/** Dónde suena de verdad la voz: ventanas de 20 ms cada 10 ms, solo dentro de los momentos en que se habla. */
export type Ears = { rms: Float32Array; on: Uint8Array };
export function hear(ch: Float32Array, talk: Range[]): Ears {
  const n = Math.round(RATE * STEP);
  const rms = new Float32Array(Math.ceil(ch.length / n));
  for (let w = 0; w < rms.length; w++) {
    let s = 0;
    const end = Math.min(ch.length, (w + 2) * n);
    for (let i = w * n; i < end; i++) s += ch[i] * ch[i];
    rms[w] = Math.sqrt(s / Math.max(1, end - w * n));
  }
  const on = new Uint8Array(rms.length);
  const inTalk = rms.map((_, w) => (talk.some((r) => w * STEP >= r.from - 0.02 && w * STEP < r.to) ? 1 : 0));
  const vals = Array.from(rms).filter((_, w) => inTalk[w]).sort((a, b) => a - b);
  const floor = vals[Math.floor(vals.length * 0.1)] ?? 0;
  const top = vals[Math.floor(vals.length * 0.95)] ?? 0;
  // Si nunca hay silencio, el piso es la voz misma: no puede pasar de una parte de lo más fuerte.
  const thr = Math.max(0.004, Math.min(floor + (top - floor) * 0.1, top * 0.12));
  for (let w = 0; w < on.length; w++) on[w] = inTalk[w] && rms[w] > thr ? 1 : 0;
  return { rms, on };
}
/** Silencios de una décima de segundo o más. */
export function silences(e: Ears, min = 0.1): Range[] {
  const out: Range[] = [];
  for (let w = 0, a = -1; w <= e.on.length; w++) {
    const quiet = w < e.on.length && !e.on[w];
    if (quiet && a < 0) a = w;
    if (!quiet && a >= 0) {
      if ((w - a) * STEP >= min - 1e-6) out.push({ from: a * STEP + (a ? STEP : 0), to: w * STEP });
      a = -1;
    }
  }
  return out;
}
/** La parte emocional empieza donde arranca la voz en la primera frase y termina donde se apaga en la última. */
export function calmRange(e: Ears, r: Range): Range {
  const a = Math.max(0, Math.floor(r.from / STEP));
  const b = Math.min(e.on.length - 1, Math.ceil(r.to / STEP));
  let x = a;
  while (x < b && !e.on[x]) x++;
  let y = b;
  while (y > x && !e.on[y]) y--;
  return x < y ? { from: x * STEP, to: y * STEP + 0.02 } : r;
}

export type Cue = Ev & { /** Cuándo suena de verdad. */ t: number; mode: 'full' | 'short' | 'calm' | 'off'; /** Decibeles respecto a la voz (corto) o pico en dBFS (completo). */ level: number; from: number; to: number };
const PEAK = db(-5.5);
/** Encima de las palabras: 12 dB por debajo de la voz de ese instante; nunca a menos de 10. */
const UNDER = db(-12);

/** Arma la capa de sonidos. `base`: todo lo demás que suena (voz y música); no se toca, solo sirve para no saturar. */
export function buildLayer(o: { events: Ev[]; voice: Float32Array; base?: Float32Array[]; talk: Range[]; calm?: Range | null; trim?: Record<string, number> }): { layer: Float32Array; cues: Cue[]; ears: Ears } {
  const total = o.voice.length / RATE;
  const layer = new Float32Array(o.voice.length);
  const base = o.base ?? [o.voice];
  const ears = hear(o.voice, o.talk);
  const gaps = silences(ears);
  const calm = o.calm ? calmRange(ears, o.calm) : null;
  const cache = new Map<string, Sound>();
  const sound = (k: Sfx, short: boolean, i: number) => {
    const key = `${k}${short}${i}`;
    if (!cache.has(key)) cache.set(key, makeSound(k, short, i));
    return cache.get(key)!;
  };
  /** Pone un sonido. Devuelve cómo quedó, o null si no cabía. */
  const put = (kind: Sfx, at: number, i: number, cut: number, soft: number): { t: number; mode: 'full' | 'short'; level: number; from: number; to: number } | null => {
    if (calm && at >= calm.from && at < calm.to) return null;
    const edge = { from: calm && at >= calm.to ? calm.to : 0, to: calm && at < calm.from ? calm.from : total };
    const gap = gaps.map((g) => ({ from: Math.max(g.from, edge.from), to: Math.min(g.to, edge.to) })).filter((g) => g.to - g.from >= 0.08 && at >= g.from - 0.1 && at < g.to + 0.1)
      .sort((a, b) => dist(a, at) - dist(b, at))[0];
    // Dentro del silencio, con sitio para que se oiga el golpe.
    const t = gap ? Math.min(Math.max(at, gap.from), gap.to - 0.07) : at;
    const full = Boolean(gap) && Math.abs(t - at) <= 0.11;
    const when = full ? t : at;
    const s = sound(kind, !full, i);
    const room0 = full && gap ? gap : edge;
    const start = Math.round((when - s.lead) * RATE);
    const a = Math.max(0, start, Math.round(room0.from * RATE));
    const b = Math.min(layer.length, start + s.data.length, Math.round(room0.to * RATE));
    if (b - a < RATE * 0.004) return null;
    const cutIn = a > start ? Math.min(480, (b - a) >> 2) : 0;
    const cutOut = b < start + s.data.length ? Math.min(960, (b - a) >> 1) : 0;
    const d = new Float32Array(b - a);
    let top = 0;
    for (let k = 0; k < d.length; k++) {
      d[k] = s.data[a - start + k] * Math.min(1, cutIn ? k / cutIn : 1, cutOut ? (d.length - k) / cutOut : 1);
      top = Math.max(top, Math.abs(d[k]));
    }
    if (!top) return null;
    let g = (PEAK * soft) / top;
    // Contra la voz, en ventanas de 20 ms: la más comprometida manda.
    let worst = Infinity;
    const n = Math.round(RATE * STEP);
    for (let w = Math.max(0, Math.floor(a / n) - 1); w * n < b && w < ears.on.length; w++) {
      if (!ears.on[w]) continue;
      let e = 0;
      for (let k = Math.max(a, w * n); k < Math.min(b, (w + 2) * n); k++) e += d[k - a] ** 2;
      const r = Math.sqrt(e / (2 * n));
      if (r > 0) worst = Math.min(worst, ears.rms[w] / r);
    }
    g = Math.min(g, worst * UNDER) * cut;
    // Si algo satura, baja el sonido. La voz nunca se toca.
    for (let tries = 0; tries < 12; tries++) {
      let ok = true;
      for (let k = 0; k < d.length && ok; k++)
        for (const c of base) {
          const was = Math.abs(c[a + k] + layer[a + k]);
          if (Math.abs(c[a + k] + layer[a + k] + d[k] * g) > Math.max(0.985, was)) ok = false;
        }
      if (ok) break;
      g *= 0.7;
    }
    for (let k = 0; k < d.length; k++) layer[a + k] += d[k] * g;
    const level = full ? 20 * Math.log10(g * top) : worst === Infinity ? 20 * Math.log10(g * top) : 20 * Math.log10(g / worst);
    return { t: when, mode: full ? 'full' : 'short', level, from: a / RATE, to: b / RATE };
  };
  const cues: Cue[] = [];
  for (const e of [...o.events].sort((a, b) => a.at - b.at)) {
    if (e.at >= total || e.at < 0) continue;
    const low = o.trim?.[e.id] ?? 0;
    const none = { ...e, t: e.at, level: 0, from: e.at, to: e.at };
    if (low >= 99) {
      cues.push({ ...none, mode: 'off' });
      continue;
    }
    const cut = db(-low);
    const parts: { kind: Sfx; at: number; i: number; soft: number }[] = [];
    if (e.kind === 'tecla' || e.kind === 'numero') {
      const span = e.span ?? 0.5;
      const n = Math.max(1, Math.min(e.kind === 'tecla' ? 40 : 9, Math.floor(span / 0.045) + 1, e.n ?? 6));
      for (let i = 0; i < n; i++) parts.push({ kind: 'tecla', at: e.at + (span * i) / Math.max(1, n), i: e.kind === 'tecla' ? i : i % 2, soft: e.kind === 'tecla' ? 0.85 : 0.6 });
      if (e.kind === 'numero') parts.push({ kind: 'numero', at: e.at + span, i: 0, soft: 1 });
    } else parts.push({ kind: e.kind, at: e.at, i: 0, soft: 1 });
    const got = parts.filter((p) => p.at < total).map((p) => put(p.kind, p.at, p.i, cut, p.soft)).filter((x) => x != null);
    if (!got.length) cues.push({ ...none, mode: calm && e.at >= calm.from - 0.05 && e.at < calm.to ? 'calm' : 'off' });
    else cues.push({ ...e, t: got[0].t, mode: got.some((x) => x.mode === 'short') ? 'short' : 'full', level: Math.max(...(got.some((x) => x.mode === 'short') ? got.filter((x) => x.mode === 'short') : got).map((x) => x.level)), from: Math.min(...got.map((x) => x.from)), to: Math.max(...got.map((x) => x.to)) });
  }
  return { layer, cues, ears };
}
const dist = (g: Range, t: number) => (t < g.from ? g.from - t : t > g.to ? t - g.to : 0);

/** Lo más cerca que queda la capa de la voz, en dB (negativo: por debajo). Null si no coincide con ninguna palabra. */
export function closest(layer: Float32Array, e: Ears): number | null {
  const n = Math.round(RATE * STEP);
  let worst = 0;
  for (let w = 0; w < e.on.length; w++) {
    if (!e.on[w]) continue;
    let s = 0;
    const end = Math.min(layer.length, (w + 2) * n);
    for (let i = w * n; i < end; i++) s += layer[i] ** 2;
    worst = Math.max(worst, Math.sqrt(s / (2 * n)) / e.rms[w]);
  }
  return worst ? 20 * Math.log10(worst) : null;
}

/** Audio suelto que empieza en el segundo 0, para ponerlo en cualquier editor. */
export function toWav(d: Float32Array, rate = RATE): Blob {
  const v = new DataView(new ArrayBuffer(44 + d.length * 2));
  const str = (p: number, s: string) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
