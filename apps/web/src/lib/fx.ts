/** Animaciones de entrada, movimiento y salida. Las usan por igual los elementos de Montaje y los diseños de Portadas. */
export type InFx = 'none' | 'fade' | 'pop' | 'up' | 'down' | 'left' | 'right' | 'zoom' | 'stamp' | 'drop' | 'spin' | 'flip' | 'wipe' | 'type' | 'stop';
export type LoopFx = 'none' | 'float' | 'beat' | 'swing' | 'shake' | 'jelly' | 'turn' | 'blink' | 'stop';
export type OutFx = 'none' | 'fade' | 'pop' | 'up' | 'down' | 'left' | 'right' | 'zoom' | 'spin';
/** `at`: segundo en que aparece. `len`: cuánto tarda en entrar. */
export type Fx = { in: InFx; loop?: LoopFx; out?: OutFx; at?: number; len?: number };

export const IN_FX: [InFx, string][] = [
  ['pop', 'Pop'], ['stop', 'Stop motion'], ['stamp', 'Sello'], ['drop', 'Cae y rebota'], ['zoom', 'Se acerca'], ['up', 'Sube'], ['down', 'Baja'], ['left', 'Desde la izquierda'], ['right', 'Desde la derecha'],
  ['spin', 'Gira'], ['flip', 'Voltea'], ['wipe', 'Se descubre'], ['type', 'Letra por letra'], ['fade', 'Suave'], ['none', 'De una vez']
];
export const LOOP_FX: [LoopFx, string][] = [
  ['none', 'Quieto'], ['stop', 'Stop motion'], ['float', 'Flota'], ['beat', 'Late'], ['swing', 'Se balancea'], ['shake', 'Tiembla'], ['jelly', 'Gelatina'], ['turn', 'Da vueltas'], ['blink', 'Parpadea']
];
export const OUT_FX: [OutFx, string][] = [
  ['none', 'Se queda'], ['fade', 'Suave'], ['pop', 'Pop'], ['zoom', 'Se acerca'], ['up', 'Sube'], ['down', 'Baja'], ['left', 'A la izquierda'], ['right', 'A la derecha'], ['spin', 'Gira']
];
/** Estilos para animar todo de un toque. */
export type FxStyle = 'capcut' | 'stop' | 'suave';
export const FX_STYLES: [FxStyle, string][] = [['capcut', 'Pop'], ['stop', 'Stop motion'], ['suave', 'Suave']];
export function styleFx(style: FxStyle, kind: 'text' | 'sticker' | 'photo', n = 0): Pick<Fx, 'in' | 'loop'> {
  if (style === 'stop') return { in: 'stop', loop: kind === 'photo' ? 'none' : 'stop' };
  if (style === 'suave') return { in: kind === 'photo' ? 'fade' : 'up', loop: kind === 'sticker' ? 'float' : 'none' };
  if (kind === 'sticker') return { in: 'pop', loop: (['swing', 'beat', 'float'] as LoopFx[])[n % 3] };
  return { in: kind === 'photo' ? 'zoom' : 'pop', loop: 'none' };
}

/** x, y: corrimiento en partes del lado corto. r: giro en radianes. show: cuánto se descubre. chars: cuántas letras se ven. */
export type Pose = { x: number; y: number; sx: number; sy: number; r: number; a: number; show: number; chars: number };
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const back = (p: number) => 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2);
const out3 = (p: number) => 1 - Math.pow(1 - p, 3);
function bounce(p: number) {
  if (p < 0.55) return (p / 0.55) ** 2;
  if (p < 0.82) return 1 - 0.12 * (1 - ((p - 0.685) / 0.135) ** 2);
  return 1 - 0.03 * (1 - ((p - 0.91) / 0.09) ** 2);
}
/** Azar fijo: la vista previa y el video final salen iguales. */
const rnd = (n: number, seed: number) => {
  const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};
export const seedOf = (id: string) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
/** Cuadros por segundo del efecto stop motion. */
const STEP = 8;

export function inLen(fx: Fx, chars = 0): number {
  if (fx.in === 'none') return 0;
  if (fx.len) return fx.in === 'type' ? Math.max(fx.len, Math.min(4, chars * 0.03)) : fx.len;
  if (fx.in === 'type') return Math.min(2.6, Math.max(0.4, chars * 0.05));
  return ({ drop: 0.7, spin: 0.5, flip: 0.45, wipe: 0.55, stop: 0.5, stamp: 0.28 } as Partial<Record<InFx, number>>)[fx.in] ?? 0.32;
}

/** Cómo se ve el elemento a los `t` segundos de aparecer y a `left` segundos de irse. Null: todavía no se ve. */
export function poseAt(fx: Fx, t: number, left: number, chars = 0, seed = 0): Pose | null {
  if (t < 0 || left <= 0) return null;
  const o: Pose = { x: 0, y: 0, sx: 1, sy: 1, r: 0, a: 1, show: 1, chars: 1 };
  const len = inLen(fx, chars);
  const p = len ? clamp(t / len) : 1;
  const soft = clamp(p * 1.6);
  if (p < 1) {
    const e = out3(p);
    switch (fx.in) {
      case 'fade': o.a = p; break;
      case 'pop': o.sx = o.sy = 0.7 + 0.3 * back(p); o.a = soft; break;
      case 'zoom': o.sx = o.sy = 0.25 + 0.75 * e; o.a = soft; break;
      case 'stamp': o.sx = o.sy = 1 + 1.3 * (1 - p) ** 2; o.r = -0.12 * (1 - p); o.a = soft; break;
      case 'drop': o.y = -0.75 * (1 - bounce(p)); o.a = clamp(p * 4); break;
      case 'up': o.y = 0.14 * (1 - e); o.a = soft; break;
      case 'down': o.y = -0.14 * (1 - e); o.a = soft; break;
      case 'left': o.x = -0.55 * (1 - e); o.a = soft; break;
      case 'right': o.x = 0.55 * (1 - e); o.a = soft; break;
      case 'spin': o.r = -Math.PI * 1.5 * (1 - e); o.sx = o.sy = 0.15 + 0.85 * back(p); o.a = soft; break;
      case 'flip': o.sx = Math.max(0.02, Math.abs(Math.cos((1 - e) * Math.PI * 1.5))); o.a = clamp(p * 3); break;
      case 'wipe': o.show = e; break;
      case 'type': o.chars = p; break;
      case 'stop': {
        // Cuatro recortes fijos, como fotos una tras otra.
        const k = Math.min(3, Math.floor(p * 4));
        o.sx = o.sy = [0.55, 1.2, 0.88, 1.06][k];
        o.r = [-0.2, 0.13, -0.08, 0.04][k];
        break;
      }
      default:
    }
  }
  const u = t - len;
  if (u > 0 && fx.loop && fx.loop !== 'none') {
    const w = u * Math.PI * 2;
    const m = clamp(u / 0.3);
    switch (fx.loop) {
      case 'float': o.y += -0.014 * Math.sin(w * 0.45) * m; break;
      case 'beat': { const b = 1 + 0.07 * Math.max(0, Math.sin(w * 1.1)) ** 3 * m; o.sx *= b; o.sy *= b; break; }
      case 'swing': o.r += 0.1 * Math.sin(w * 0.6) * m; break;
      case 'shake': o.x += 0.005 * Math.sin(w * 7) * m; o.r += 0.022 * Math.sin(w * 5.3) * m; break;
      case 'jelly': { const j = 0.07 * Math.sin(w * 1.2) * m; o.sx *= 1 + j; o.sy *= 1 - j; break; }
      case 'turn': o.r += w * 0.2; break;
      case 'blink': o.a *= 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(w * 0.9)); break;
      case 'stop': { const n = Math.floor((u * STEP) / 2); o.r += 0.045 * rnd(n, seed); o.x += 0.004 * rnd(n, seed + 1); o.y += 0.004 * rnd(n, seed + 2); break; }
      default:
    }
  }
  const out = fx.out ?? 'none';
  const ol = out === 'fade' ? 0.18 : 0.28;
  if (out !== 'none' && left < ol) {
    const q = clamp(left / ol);
    const e = out3(q);
    o.a *= out === 'fade' ? q : clamp(q * 1.6);
    if (out === 'pop') { const k = Math.max(0.05, q < 0.7 ? q / 0.7 * 1.12 : 1 + (1 - q) * 0.4); o.sx *= k; o.sy *= k; }
    if (out === 'zoom') { o.sx *= 2 - e; o.sy *= 2 - e; }
    if (out === 'up') o.y -= 0.2 * (1 - e);
    if (out === 'down') o.y += 0.2 * (1 - e);
    if (out === 'left') o.x -= 0.55 * (1 - e);
    if (out === 'right') o.x += 0.55 * (1 - e);
    if (out === 'spin') { o.r += Math.PI * (1 - e); o.sx *= Math.max(0.05, q); o.sy *= Math.max(0.05, q); }
  }
  return o;
}
/** Las primeras letras de un texto en líneas. */
export function firstChars(lines: string[], part: number): string[] {
  let left = Math.round(lines.reduce((a, l) => a + l.length, 0) * part);
  return lines.map((l) => {
    const s = l.slice(0, Math.max(0, left));
    left -= l.length;
    return s;
  });
}
