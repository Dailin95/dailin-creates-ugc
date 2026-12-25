/** Borde de papel roto, siempre igual para la misma semilla. `amp` y el resultado van de 0 (arriba) a 1 (abajo). */
export function tornEdge(seed: number, n = 110): [number, number][] {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const wave = [rnd() * 6, rnd() * 6, rnd() * 6];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const y = 0.5 + 0.2 * Math.sin(t * 7 + wave[0]) + 0.11 * Math.sin(t * 19 + wave[1]) + 0.06 * Math.sin(t * 47 + wave[2]) + (rnd() - 0.5) * 0.2;
    return [Math.min(1, Math.max(0, t + (i % n ? (rnd() - 0.5) * 0.006 : 0))), Math.min(1, Math.max(0, y))];
  });
}
/** Para `clip-path`: el borde ocupa `h` píxeles a partir de `top`. */
export const tornClip = (seed: number, h: number, top = 0) =>
  `polygon(${tornEdge(seed).map(([x, y]) => `${(x * 100).toFixed(2)}% ${(top + y * h).toFixed(1)}px`).join(',')},100% 100%,0 100%)`;
/** Para un `<path>` en un lienzo de 1200 × 60, lleno hacia abajo. */
export const tornPath = (seed: number) => `M${tornEdge(seed).map(([x, y]) => `${(x * 1200).toFixed(1)} ${(y * 44).toFixed(1)}`).join('L')}L1200 60L0 60Z`;
