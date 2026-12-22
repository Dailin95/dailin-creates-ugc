/** Escanea una inspiración en el dispositivo: el enlace (cuenta y descripción), el video (lo que dice, lo que muestra y sus cortes) y las capturas (números). */
import { openClip } from './render';
import { mergeCounts, readCounts, type Count } from './counts';
import { readImage, type Line } from './ocr';
import { readPace } from './pacing';
import { supabase } from './supabase';
import { transcribeAudio } from './transcribe';

const LINK = /https?:\/\/[^\s<>"']+/gi;
export const isNet = (u: string): boolean => {
  try {
    const h = new URL(u).hostname.toLowerCase();
    return ['tiktok.com', 'instagram.com', 'youtube.com', 'youtu.be'].some((d) => h === d || h.endsWith(`.${d}`));
  } catch {
    return false;
  }
};
/** Todos los enlaces de un texto pegado, sin repetir y sin los códigos de seguimiento que agrega la app. */
export function linksIn(text: string): string[] {
  const out = (text.replace(/(^|\s)((?:www\.|vm\.|vt\.|m\.)?(?:tiktok\.com|instagram\.com|youtube\.com|youtu\.be)\/)/gi, '$1https://$2').match(LINK) ?? []).map((raw) => {
    try {
      const u = new URL(raw.replace(/[).,;]+$/, ''));
      if (isNet(u.href)) [...u.searchParams.keys()].forEach((k) => k !== 'v' && u.searchParams.delete(k));
      return u.href;
    } catch {
      return '';
    }
  });
  return [...new Set(out.filter(Boolean))].slice(0, 10);
}
export type LinkInfo = { url: string; author: string; caption: string };
export async function scanLink(url: string): Promise<LinkInfo | null> {
  // TikTok y los perfiles llevan la cuenta en el propio enlace.
  const own = /\/@([\w.]{2,30})/.exec(url)?.[1];
  const base = { url, author: own ? `@${own}` : '', caption: '' };
  if (!isNet(url)) return base;
  const { data, error } = await supabase.functions.invoke('inspo', { body: { url } });
  const d = data as { url?: string; author?: string; caption?: string; error?: string } | null;
  if (error || !d || d.error) return own ? base : null;
  return { url: d.url || url, author: d.author || base.author, caption: d.caption ?? '' };
}

// Botones y avisos de las apps: no son parte del video.
const UI = /^(seguir|siguiendo|follow(ing)?|me gusta|likes?|compartir|share|guardar|save|enviar|send|comentar|comments?|comentarios|reels?|para ti|for you|amigos|friends|inicio|home|buscar|search|perfil|profile|bandeja|inbox|tiktok|instagram|audio original|original audio|patrocinado|sponsored|m[aá]s|more|ver traducci[oó]n|see translation|live|explorar|explore|responder|reply)\b.{0,14}$/i;
const real = (l: Line) => l.conf >= 68 && !UI.test(l.text) && !/^@|https?:|^\W*[\d:.,%]+\W*[kmb]?$/i.test(l.text) && (l.text.match(/\p{L}/gu)?.length ?? 0) >= Math.max(3, l.text.replace(/\s/g, '').length * 0.7);
/** Texto grande que la persona puso en el video: sin la barra de arriba ni la descripción de abajo. */
function onScreen([a, b]: [Line[], Line[]]): string {
  const best = [a, b].map((ls) => {
    const ok = ls.filter((l) => real(l) && l.y > 0.07 && l.y < 0.78 && l.h > 0.012);
    const top = Math.max(0, ...ok.map((l) => l.h));
    return ok.filter((l) => l.h >= top * 0.55).sort((x, y) => x.y - y.y).map((l) => l.text).join(' ');
  });
  return (best[0].length >= best[1].length ? best[0] : best[1]).replace(/\s+/g, ' ').trim().slice(0, 180);
}
export type ShotInfo = { counts: Count[]; author: string };
export async function scanShot(file: Blob): Promise<ShotInfo> {
  const im = await createImageBitmap(file).catch(() => null);
  if (!im) throw new Error('No pude abrir esa imagen.');
  try {
    const [a, b] = await readImage(im, im.width, im.height);
    const txt = (l: Line[]) => l.map((x) => x.text).join('\n');
    return { counts: mergeCounts(readCounts(txt(a)), readCounts(txt(b))).slice(0, 24), author: /@([\w.]{3,30})/.exec(`${txt(a)}\n${txt(b)}`)?.[0].replace(/\.$/, '') ?? '' };
  } finally {
    im.close();
  }
}
export type VideoInfo = { dur: number; lens: number[]; said: string; first: string; shown: string; missed: string[] };
const lengthOf = (file: Blob) => new Promise<number>((ok, bad) => {
  const v = document.createElement('video');
  const url = URL.createObjectURL(file);
  const end = (f: () => void) => {
    URL.revokeObjectURL(url);
    v.removeAttribute('src');
    f();
  };
  v.preload = 'metadata';
  v.muted = true;
  v.onloadedmetadata = () => end(() => ok(v.duration));
  v.onerror = () => end(() => bad(new Error('No pude abrir ese video.')));
  v.src = url;
});
/** Primera frase completa de lo que dice, que es el gancho hablado. */
export function firstLine(text: string): string {
  const t = text.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const s = /^.{8,140}?[.!?…](?=\s|$)/.exec(t)?.[0] ?? t.slice(0, 120).replace(/\s\S*$/, (x) => (t.length > 120 ? '' : x));
  return s.trim();
}
export async function scanVideo(picked: Blob, lang: 'spanish' | 'english', say: (s: string) => void): Promise<VideoInfo> {
  say('Abriendo el video…');
  // Se abre siempre como video, diga lo que diga el archivo: así nunca se interpreta como otra cosa.
  const file = await new Response(picked, { headers: { 'content-type': 'video/mp4' } }).blob();
  const dur = await lengthOf(file);
  if (!Number.isFinite(dur) || dur <= 0) throw new Error('No pude leer ese video.');
  if (dur > 300) throw new Error('Ese video pasa de 5 minutos. Recórtalo o sube solo el pedazo que te gustó.');
  const out: VideoInfo = { dur, lens: [], said: '', first: '', shown: '', missed: [] };
  // Cada parte va por su lado: si una falla, las demás se quedan.
  try {
    out.lens = await readPace(file, dur, (p) => say(`Contando los cortes… ${Math.round(p * 100)}%`));
  } catch {
    out.missed.push('los cortes');
  }
  try {
    say('Leyendo el texto en pantalla…');
    const url = URL.createObjectURL(file);
    const src = await openClip({ blob: file, url, name: 'inspiración', segs: [] }, 1080, 1920, 'contain');
    try {
      for await (const f of src.at([0.4, 1.4, 2.6].filter((t) => t < dur - 0.05))) {
        const t = f ? onScreen(await readImage(f, 1080, 1920)) : '';
        if (t.length > out.shown.length + 2) out.shown = t;
      }
    } finally {
      src.close();
      URL.revokeObjectURL(url);
    }
  } catch {
    out.missed.push('el texto en pantalla');
  }
  try {
    const t = await transcribeAudio(await file.arrayBuffer(), lang, say);
    out.said = t.text;
    out.first = firstLine(t.text);
  } catch (e) {
    if (!/casi no tiene audio/.test((e as Error).message)) out.missed.push('lo que dice');
  }
  return out;
}
const s1 = (n: number) => n.toFixed(1).replace('.', ',').replace(',0', '');
/** Cómo está hecho, solo con lo que se midió. */
export function makeup(v: VideoInfo): string {
  const cuts = v.lens.length;
  const seen = v.lens.reduce((a, b) => a + b, 0);
  return [
    `Dura ${s1(v.dur)} s`,
    cuts > 1 ? `${cuts} tomas de unos ${s1(seen / cuts)} s` : cuts === 1 ? 'una sola toma, sin cortes' : '',
    cuts > 1 ? `primer corte a los ${s1(v.lens[0])} s` : '',
    v.shown ? 'texto en pantalla en los primeros 3 s' : '',
    v.said ? 'con voz' : v.missed.includes('lo que dice') ? '' : 'sin voz'
  ].filter(Boolean).join(' · ');
}
