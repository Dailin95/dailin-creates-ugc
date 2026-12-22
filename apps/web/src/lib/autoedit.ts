import { segLen, speedOf, type Seg } from './segments';
import { fmtDur } from './clipmeta';
import { PRESETS, type Format, type SubStyle } from './substyle';

export type Check = { ok: boolean; text: string };
export type AutoResult = { segs: Seg[][]; headline: string; style: SubStyle; checks: Check[] };

/** Segundos que dura el titular grande al inicio del video. */
export const HEADLINE_SECS = 3.2;

const FILLERS = new Set(['eh', 'ehh', 'em', 'emm', 'mm', 'mmm', 'hmm', 'um', 'umm', 'uh', 'uhh', 'este', 'esteee', 'aja', 'ajá', 'o', 'sea']);
const GREETINGS = new Set(['hola', 'hey', 'hi', 'hello', 'oye', 'okay', 'ok', 'bueno']);

const clean = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Una frase entera que es solo muletilla ("eh", "mmm", "o sea") se descarta. Nunca se corta una frase con contenido. */
function isFiller(text: string): boolean {
  const words = text.split(/\s+/).map(clean).filter(Boolean);
  return words.length > 0 && words.length <= 3 && words.every((w) => FILLERS.has(w));
}

/** Titular: arranque de la primera frase conservada, sin saludo, máximo 5 palabras. Se puede editar. */
export function pickHeadline(segs: Seg[][]): string {
  const first = segs.flat().find((s) => s.keep && s.text.trim());
  if (!first) return '';
  let words = first.text.trim().split(/\s+/);
  while (words.length > 2 && GREETINGS.has(clean(words[0]))) words = words.slice(1);
  return words.slice(0, 5).join(' ').replace(/[,;:]+$/, '');
}

/** Tiempo del montaje (segundos) en el punto `t` del clip `idx`, contando solo lo conservado. */
export function montageTime(items: { segs: Seg[] }[], idx: number, t: number): number {
  let sum = 0;
  for (let i = 0; i < idx && i < items.length; i++) for (const s of items[i].segs) if (s.keep) sum += segLen(s);
  const cur = items[idx];
  if (!cur) return sum;
  for (const s of cur.segs) {
    if (!s.keep) continue;
    if (t >= s.end) sum += segLen(s);
    else if (t > s.start) sum += (t - s.start) / speedOf(s);
  }
  return sum;
}

/** Titular grande, palabra por palabra, que sale con un fundido. */
export function drawHeadline(g: CanvasRenderingContext2D, text: string, t: number, W: number, H: number) {
  const words = text.trim().split(/\s+/).filter(Boolean).slice(0, 8);
  if (!words.length || t >= HEADLINE_SECS) return;
  const shown = Math.min(words.length, Math.floor(t / 0.3) + 1);
  let fs = Math.round(Math.min(W, H) * 0.17);
  const face = (n: number) => `800 ${n}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
  g.font = face(fs);
  const widest = Math.max(...words.map((w) => g.measureText(w).width));
  if (widest > W * 0.9) {
    fs = Math.floor((fs * W * 0.9) / widest);
    g.font = face(fs);
  }
  const space = g.measureText(' ').width;
  const lines: { w: string; i: number; x: number }[][] = [];
  const widths: number[] = [];
  let cur: { w: string; i: number; x: number }[] = [];
  let cw = 0;
  words.forEach((w, i) => {
    const ww = g.measureText(w).width;
    if (cur.length && cw + space + ww > W * 0.88) {
      lines.push(cur);
      widths.push(cw);
      cur = [];
      cw = 0;
    }
    const x = cur.length ? cw + space : 0;
    cur.push({ w, i, x });
    cw = x + ww;
  });
  lines.push(cur);
  widths.push(cw);

  const lh = fs * 1.02;
  const top = H * 0.3 - (lines.length * lh) / 2;
  const fade = Math.min(1, Math.max(0, (HEADLINE_SECS - t) / 0.35));
  g.save();
  g.globalAlpha = fade;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  lines.forEach((ln, li) => {
    const y = top + (li + 0.5) * lh;
    const x0 = (W - widths[li]) / 2;
    ln.forEach((w) => {
      if (w.i >= shown) return;
      g.shadowColor = 'rgba(0,0,0,0.35)';
      g.shadowBlur = fs * 0.12;
      g.fillStyle = '#35F0EE';
      g.fillText(w.w, x0 + w.x, y);
    });
  });
  g.restore();
}

/** Edición automática: quita muletillas, elige estilo y titular, y revisa que todo quede en zona segura. */
export function autoEdit(input: { segs: Seg[][]; durations: (number | null)[]; fmt: Format; skipped: number; base?: SubStyle }): AutoResult {
  const checks: Check[] = [];
  let fillers = 0;
  const segs = input.segs.map((list) =>
    list.map((s) => {
      if (s.keep && isFiller(s.text)) {
        fillers++;
        return { ...s, keep: false };
      }
      return s;
    })
  );
  const kept = segs.flat().filter((s) => s.keep);
  const total = kept.reduce((a, s) => a + (s.end - s.start), 0);
  const phrases = kept.filter((s) => s.text.trim()).length;
  const silent = segs.filter((l) => l.length > 0 && l.every((s) => !s.text.trim())).length;

  // Estilo: el tuyo (Mi estilo) si viene; si no, karaoke. Siempre dentro de la zona segura de Reels/TikTok.
  const base = input.base ?? PRESETS.find((p) => p.name === 'Karaoke')?.style ?? PRESETS[0].style;
  const reels = input.fmt.h / input.fmt.w > 1.5;
  // Subtítulos que destacan la palabra clave de cada frase (grandes, de pocas palabras a la vez).
  let style: SubStyle = { ...base, effect: 'destacar', size: Math.max(base.size, 6), upper: false };
  let moved = false;
  if (reels && (style.y < 14 || style.y > 76)) {
    style = { ...style, y: Math.min(76, Math.max(14, style.y)) };
    moved = true;
  }

  checks.push({ ok: true, text: `Formato ${input.fmt.note}` });
  checks.push({ ok: total > 0, text: total > 0 ? `Dura ${fmtDur(total)} con ${phrases ? `${phrases} frases` : `${segs.length} clips`}` : 'No quedó nada conservado' });
  if (input.durations.every((d) => d != null)) {
    const orig = (input.durations as number[]).reduce((a, d) => a + d, 0);
    const cut = Math.max(0, orig - total);
    checks.push({ ok: true, text: `Quité ${Math.round(cut)} s de silencios y partes sin voz` });
  }
  if (silent) checks.push({ ok: true, text: `${silent} clip(s) sin voz van con su mejor parte` });
  if (phrases) checks.push({ ok: true, text: fillers ? `Quité ${fillers} muletillas sueltas` : 'No encontré muletillas sueltas' });
  checks.push({
    ok: true,
    text: reels
      ? moved
        ? 'Moví los subtítulos para que la interfaz de TikTok/Reels no los tape'
        : 'Subtítulos dentro de la zona que la interfaz de TikTok/Reels no tapa'
      : 'Zona segura: solo aplica a formato vertical'
  });
  checks.push({ ok: style.size >= 4.5, text: `Tamaño de subtítulo ${style.size}% (legible desde 4.5%)` });
  if (input.skipped > 0) checks.push({ ok: false, text: `${input.skipped} clip(s) no están en Drive y se dejaron fuera` });

  return { segs, headline: pickHeadline(segs), style, checks };
}
