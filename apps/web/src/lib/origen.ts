const SITES: [RegExp, string][] = [
  [/instagram|^ig$/, 'Instagram'], [/tiktok/, 'TikTok'], [/facebook|^fb(\.|$)/, 'Facebook'], [/pinterest|^pin\.it/, 'Pinterest'], [/youtu/, 'YouTube'],
  [/linkedin|^lnkd/, 'LinkedIn'], [/threads/, 'Threads'], [/mail/, 'Correo'], [/google/, 'Google'], [/bing/, 'Bing'], [/sideshift/, 'SideShift']
];
/** De dónde llega: la etiqueta del enlace, si trae; si no, la página anterior. Solo el sitio, nunca la dirección completa. */
export function sourceOf(search: string, referrer: string, ua: string, host: string): string {
  const q = new URLSearchParams(search);
  let from = (q.get('utm_source') ?? '').toLowerCase().trim();
  if (!from && referrer) {
    try { from = new URL(referrer).hostname.replace(/^www\./, ''); } catch { /* sin página anterior */ }
    if (from === host) from = '';
  }
  if (!from && q.has('igsh')) from = 'instagram';
  if (!from) from = /instagram/i.test(ua) ? 'instagram' : /tiktok|musical_ly|bytedance/i.test(ua) ? 'tiktok' : '';
  if (!from) return 'Directo';
  return SITES.find(([re]) => re.test(from))?.[1] ?? from.slice(0, 60);
}
