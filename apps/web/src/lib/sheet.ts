/** Corta una hoja llena de stickers (fondo liso y borde blanco, como las de Canva) en stickers sueltos. Todo en el dispositivo. */
export type Piece = { x: number; y: number; w: number; h: number; px: Uint8ClampedArray; /** Lado por donde la hoja lo cortaba. */ cut: '' | 'bajo' | 'corte'; ratio: number };

export function splitSheet(d: Uint8ClampedArray, w: number, h: number): Piece[] | null {
  const N = w * h;
  // 1. El color del fondo: el que más se repite.
  const count = new Map<number, number>();
  for (let i = 0; i < N; i += 3) {
    if (d[i * 4 + 3] < 250) return null; // ya viene recortado
    const k = ((d[i * 4] >> 2) << 12) | ((d[i * 4 + 1] >> 2) << 6) | (d[i * 4 + 2] >> 2);
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  const [k0] = [...count].sort((a, b) => b[1] - a[1])[0];
  const C = [((k0 >> 12) & 63) * 4 + 2, ((k0 >> 6) & 63) * 4 + 2, (k0 & 63) * 4 + 2];
  // Sobre fondo blanco el borde del sticker no se distingue: eso ya lo resuelve el recorte de siempre.
  if (Math.min(...C) > 236) return null;
  const off = (i: number) => Math.max(Math.abs(d[i * 4] - C[0]), Math.abs(d[i * 4 + 1] - C[1]), Math.abs(d[i * 4 + 2] - C[2]));
  // 2. Zonas de fondo: las grandes, y los huecos lisos dentro de un sticker (el asa de una taza).
  const back = new Uint8Array(N);
  const seen = new Uint8Array(N);
  const todo = new Int32Array(N);
  let total = 0;
  for (let s = 0; s < N; s++) {
    if (seen[s] || off(s) > 9) continue;
    let head = 0;
    let end = 0;
    let exact = 0;
    todo[end++] = s;
    seen[s] = 1;
    while (head < end) {
      const i = todo[head++];
      if (off(i) <= 3) exact++;
      const x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < N && !seen[j] && off(j) <= 9) { seen[j] = 1; todo[end++] = j; }
    }
    if (end > N * 0.02 || (end > N * 0.00012 && exact / end > 0.72)) {
      for (let q = 0; q < end; q++) back[todo[q]] = 1;
      total += end;
    }
  }
  if (total < N * 0.2 || total > N * 0.95) return null;
  // 3. Lo que queda, pieza por pieza.
  const id = new Int32Array(N);
  const out: Piece[] = [];
  let framed = 0;
  let n = 0;
  const small = Math.min(w, h) * 0.05;
  for (let s = 0; s < N; s++) {
    if (back[s] || id[s]) continue;
    n++;
    let head = 0;
    let end = 0;
    let [x0, y0, x1, y1] = [w, h, 0, 0];
    let edge = 0;
    let white = 0;
    todo[end++] = s;
    id[s] = n;
    const tones = new Map<number, number>();
    while (head < end) {
      const i = todo[head++];
      const x = i % w;
      const y = (i / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      const t = ((d[i * 4] >> 4) << 8) | ((d[i * 4 + 1] >> 4) << 4) | (d[i * 4 + 2] >> 4);
      tones.set(t, (tones.get(t) ?? 0) + 1);
      let rim = false;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const X = x + a;
        const Y = y + b;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const j = Y * w + X;
        if (back[j]) rim = true;
        else if (!id[j]) { id[j] = n; todo[end++] = j; }
      }
      if (rim) {
        edge++;
        // Dos o tres puntos hacia adentro ya tiene que haber borde blanco.
        for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) {
          const X = x + a;
          const Y = y + b;
          if (X >= 0 && Y >= 0 && X < w && Y < h) {
            const j = (Y * w + X) * 4;
            if (Math.min(d[j], d[j + 1], d[j + 2]) > 236) { white++; break; }
          }
        }
      }
    }
    const pw = x1 - x0 + 1;
    const ph = y1 - y0 + 1;
    if (Math.max(pw, ph) < small * 1.3 || Math.min(pw, ph) < small * 0.5) continue;
    // El letrero con el nombre de la hoja: ancho, bajito y casi de un solo color.
    const flat = Math.max(...tones.values()) / end;
    if (pw / ph > 2.6 && flat > 0.55 && y0 < h * 0.2) continue;
    if (white / Math.max(1, edge) > 0.6) framed++;
    const px = new Uint8ClampedArray(pw * ph * 4);
    for (let q = 0; q < end; q++) {
      const i = todo[q];
      const x = i % w;
      const y = (i / w) | 0;
      const o = ((y - y0) * pw + (x - x0)) * 4;
      let near = false;
      for (let a = -2; a <= 2 && !near; a++) for (let b = -2; b <= 2; b++) {
        const X = x + a;
        const Y = y + b;
        if (X >= 0 && Y >= 0 && X < w && Y < h && back[Y * w + X]) { near = true; break; }
      }
      px[o] = d[i * 4];
      px[o + 1] = d[i * 4 + 1];
      px[o + 2] = d[i * 4 + 2];
      px[o + 3] = 255;
      if (near) {
        // El filo mezcla blanco con el fondo gris: se vuelve blanco transparente y no queda una sombra sucia.
        const a = [0, 1, 2].map((c) => (d[i * 4 + c] - C[c]) / (255 - C[c]));
        const lo = Math.min(...a);
        const hi = Math.max(...a);
        if (lo > -0.05 && hi - lo < 0.14 && hi < 0.97) {
          px[o] = px[o + 1] = px[o + 2] = 255;
          px[o + 3] = Math.max(0, Math.min(255, ((a[0] + a[1] + a[2]) / 3) * 255));
        }
      }
    }
    const low = y1 >= h - 2;
    const side = x0 <= 1 || y0 <= 1 || x1 >= w - 2;
    out.push({ x: x0, y: y0, w: pw, h: ph, px, cut: side ? 'corte' : low ? 'bajo' : '', ratio: ph / pw });
  }
  // Una foto cualquiera no es una hoja: hacen falta varias piezas y casi todas con borde blanco.
  return out.length >= 4 && framed / out.length >= 0.6 ? out : null;
}
