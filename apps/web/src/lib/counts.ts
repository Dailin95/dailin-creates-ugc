/** Números de redes tal como salen en una captura: «12.3K», «1,2 M», «345 mil», «12.345». Sin dependencias, para poder probarlo solo. */
export type Count = { n: number; label: string; kind: 'vistas' | 'gusta' | 'seguidores' | '' };

const UNIT: Record<string, number> = { k: 1e3, mil: 1e3, m: 1e6, mill: 1e6, millones: 1e6, b: 1e9 };
export function toNumber(raw: string): number | null {
  const m = /^(\d{1,3}(?:[.,\s]\d{3})+|\d+(?:[.,]\d{1,2})?)\s?(k|mil|mill|millones|m|b)?\.?$/i.exec(raw.trim());
  if (!m) return null;
  const unit = m[2] ? UNIT[m[2].toLowerCase()] : 1;
  // «12.345» son doce mil; «12.3K» es doce coma tres mil.
  const whole = /^\d{1,3}([.,\s]\d{3})+$/.test(m[1]) && unit === 1;
  const v = whole ? Number(m[1].replace(/\D/g, '')) : Number(m[1].replace(',', '.'));
  return Number.isFinite(v) ? Math.round(v * unit) : null;
}
const NUM = '\\d{1,3}(?:[.,]\\d{3})+|\\d+(?:[.,]\\d{1,2})?';
const RX = new RegExp(`(?<![\\d:/@#%$.,\\w-])(${NUM})\\s?(k|mil|millones|mill|m|b)?(?![\\d:/%\\w-]|[.,]\\d)`, 'gi');
const VIEWS = /^\W*(vistas?|visualizaci|reproducci|views?|plays?)/i;
const LIKES = /^\W*(me gusta|likes?)/i;
const FANS = /^\W*(seguidores|followers|seguidos|following|publicaciones|posts?)\b/i;

export function readCounts(text: string): Count[] {
  const out: Count[] = [];
  // El lector a veces pierde el punto: «15 3K» es 15.3K.
  for (const line of text.replace(/(?<![\d.,])(\d{1,3}) (\d)\s?(?=[KM]\b)/g, '$1.$2').split('\n'))
    for (const m of line.matchAll(RX)) {
      const label = m[0].trim();
      const n = toNumber(label);
      const rest = line.slice((m.index ?? 0) + m[0].length);
      const kind = VIEWS.test(rest) ? 'vistas' : LIKES.test(rest) ? 'gusta' : FANS.test(rest) ? 'seguidores' : '';
      // Sin una palabra al lado, un número pequeño suele ser la hora, la batería o una fecha.
      if (n == null || (!kind && !m[2] && (n < 100 || (n >= 1990 && n <= 2035)))) continue;
      out.push({ n, label, kind });
    }
  return out;
}
/** Une dos lecturas de la misma captura sin repetir los números que salieron en las dos. */
export function mergeCounts(a: Count[], b: Count[]): Count[] {
  const out = [...a];
  const left = a.map((x) => x.n);
  for (const x of b) {
    const i = left.indexOf(x.n);
    if (i >= 0) {
      left.splice(i, 1);
      const same = out.find((y) => y.n === x.n && !y.kind);
      if (same && x.kind) same.kind = x.kind;
    } else out.push({ ...x });
  }
  return out;
}
export const median = (v: number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  const k = s.length >> 1;
  return s.length ? Math.round(s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2) : 0;
};
/** Con 4 o más números sueltos es la cuadrícula de un perfil: lo normal de la cuenta es la mediana de los otros. */
export function usual(all: Count[], mine: number): number {
  const loose = all.filter((x) => x.kind === '' || x.kind === 'vistas').map((x) => x.n);
  const i = loose.indexOf(mine);
  if (i >= 0) loose.splice(i, 1);
  return loose.length >= 3 ? median(loose) : 0;
}
