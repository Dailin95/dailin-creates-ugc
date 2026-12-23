/** Encuentra el pulso de tu música para que los cortes caigan con ella. Se calcula en el dispositivo. */
export type Beat = { every: number; first: number; bpm: number };

const HOP = 0.01;

export function findBeat(b: AudioBuffer): Beat | null {
  const ch = b.getChannelData(0);
  const n = Math.floor(b.sampleRate * HOP);
  const frames = Math.min(Math.floor(ch.length / n), 6000);
  if (frames < 400) return null;
  // Solo los golpes graves: un filtro sencillo deja pasar bombo y bajo.
  const k = Math.exp((-2 * Math.PI * 160) / b.sampleRate);
  let low = 0;
  let prev = 0;
  const hit = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let e = 0;
    let all = 0;
    for (let i = f * n; i < (f + 1) * n; i++) {
      low = ch[i] * (1 - k) + low * k;
      e += low * low;
      all += ch[i] * ch[i];
    }
    const v = Math.log(1e-5 + e / n) + 0.4 * Math.log(1e-5 + all / n);
    hit[f] = f ? Math.max(0, v - prev) : 0;
    prev = v;
  }
  const mean = hit.reduce((a, x) => a + x, 0) / frames;
  for (let f = 0; f < frames; f++) hit[f] = Math.max(0, hit[f] - mean);
  let best = 0;
  let top = 0;
  let sum = 0;
  let count = 0;
  const at = (x: number) => {
    const i = Math.floor(x);
    return i + 1 < frames ? hit[i] + (hit[i + 1] - hit[i]) * (x - i) : 0;
  };
  // Pasos finos: un error de medio cuadro por golpe se vuelve medio segundo al final de la canción.
  for (let lag = 36; lag <= 92; lag += 0.05) {
    let s = 0;
    for (const m of [1, 2, 4, 8]) for (let f = 0; f + lag * m + 1 < frames; f += 1) s += hit[f] * at(f + lag * m);
    const v = s * Math.exp(-0.5 * Math.pow(Math.log2(lag / 54) / 0.9, 2));
    sum += v;
    count++;
    if (v > top) {
      top = v;
      best = lag;
    }
  }
  if (!best || top < (sum / count) * 1.35) return null;
  let first = 0;
  let high = -1;
  for (let p = 0; p < best; p++) {
    let s = 0;
    for (let f = p; f < frames; f += best) s += at(f) + 0.5 * at(f + 1);
    if (s > high) {
      high = s;
      first = p;
    }
  }
  // Afina el pulso con toda la canción a la vez, para que no se corra al final.
  const base = best;
  const from = first;
  for (let e = base * 0.993; e <= base * 1.007; e += base * 0.0004)
    for (let p = Math.max(0, from - 6); p <= from + 6; p += 0.5) {
      let s = 0;
      for (let f = p; f < frames; f += e) s += at(f) + 0.5 * at(f + 1);
      s /= frames / e;
      if (s > high / (frames / base) + 1e-6) {
        high = (s * frames) / base;
        best = e;
        first = p;
      }
    }
  return { every: best * HOP, first: first * HOP, bpm: Math.round(60 / (best * HOP)) };
}

/** El golpe más cercano a `t` (la música se repite cada `loop` segundos). */
export function nearBeat(b: Beat, t: number, loop: number): number {
  const turn = Math.floor(t / loop) * loop;
  return Math.max(0, turn + b.first + Math.round((t - turn - b.first) / b.every) * b.every);
}
