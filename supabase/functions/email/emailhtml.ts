// Arma el HTML del correo (tablas + estilos en línea, compatible con Gmail/Outlook/Apple Mail).
// Lo usan la vista previa y, más adelante, el envío. Las fotos van incrustadas por URL pública, no como adjuntos.

export type Design = {
  logo?: string;
  logoWidth?: number;
  logoAlign?: 'left' | 'center';
  comps?: { path: string; spec: unknown }[];
  hero?: string;
  extras?: string[];
  heroWidth?: number;
  heroAlign?: 'left' | 'center';
  radius?: number;
  accent?: string;
  bg?: string;
  portfolioUrl?: string;
  instagram?: string;
  tiktok?: string;
  showSocials?: boolean;
};

export type Draft = {
  id: string;
  status: string;
  to_email: string | null;
  brand_name: string | null;
  contact_name: string | null;
  from_name: string | null;
  from_email: string | null;
  reply_to: string | null;
  subject: string | null;
  preheader: string | null;
  greeting: string | null;
  body: string | null;
  cta_text: string | null;
  cta_url: string | null;
  signature: string | null;
  language: string | null;
  design: Design | null;
  follow_up_on: string | null;
  approved_at: string | null;
  test_sent_at: string | null;
  updated_at: string;
};

export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const paras = (t: string, style: string): string =>
  t
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="${style}">${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

const safeUrl = (u: string | undefined): string => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : '');

export function renderEmail(d: Draft, url: (path: string) => string): string {
  const g = d.design ?? {};
  const accent = /^#[0-9a-f]{6}$/i.test(g.accent ?? '') ? (g.accent as string) : '#33452F';
  const bg = /^#[0-9a-f]{6}$/i.test(g.bg ?? '') ? (g.bg as string) : '#F9F7F2';
  const radius = Math.min(40, Math.max(0, g.radius ?? 12));
  const heroW = Math.min(100, Math.max(30, g.heroWidth ?? 100));
  const align = g.heroAlign === 'center' ? 'center' : 'left';
  const font = "Georgia,'Times New Roman',serif";
  const sans = "-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
  const text = `margin:0 0 14px;font-family:${sans};font-size:16px;line-height:1.6;color:#1B1B17;`;
  const img = (path: string, w: number, alt: string, center: boolean) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="${center ? 'center' : 'left'}" style="padding:0 0 16px;"><img src="${esc(url(path))}" alt="${esc(alt)}" width="${Math.round((w / 100) * 560)}" style="display:block;width:${w}%;max-width:100%;height:auto;border:0;border-radius:${radius}px;"></td></tr></table>`;
  const lw = Math.min(400, Math.max(40, g.logoWidth ?? 140));
  const la = g.logoAlign === 'center' ? 'center' : 'left';
  const logo = g.logo
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="${la}" style="padding:0 0 22px;"><img src="${esc(url(g.logo))}" alt="${esc(d.from_name ?? 'Logo')}" width="${lw}" style="display:block;width:${lw}px;max-width:100%;height:auto;border:0;"></td></tr></table>`
    : `<p style="margin:0 0 22px;font-family:${font};font-size:22px;text-align:${la};color:${accent};">${esc(d.from_name ?? '')}</p>`;
  const hero = g.hero ? img(g.hero, heroW, d.brand_name ?? 'Foto', align === 'center') : '';
  const extras = (g.extras ?? []).map((p) => img(p, 100, 'Foto', false)).join('');
  const greeting = d.greeting ? paras(d.greeting, text) : '';
  const body = paras(d.body ?? '', text);
  const ctaUrl = safeUrl(d.cta_url ?? undefined);
  const cta =
    d.cta_text && ctaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 22px;"><tr><td style="background:${accent};border-radius:999px;"><a href="${esc(ctaUrl)}" style="display:inline-block;padding:14px 28px;font-family:${sans};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">${esc(d.cta_text)}</a></td></tr></table>`
      : '';
  const sig = d.signature ? paras(d.signature, `margin:0 0 4px;font-family:${font};font-size:17px;line-height:1.5;color:#1B1B17;`) : '';
  const links: string[] = [];
  const pf = safeUrl(g.portfolioUrl);
  if (pf) links.push(`<a href="${esc(pf)}" style="color:${accent};">Portfolio</a>`);
  if (g.showSocials !== false && g.instagram) links.push(`<a href="https://instagram.com/${esc(g.instagram)}" style="color:${accent};">Instagram</a>`);
  if (g.showSocials !== false && g.tiktok) links.push(`<a href="https://tiktok.com/@${esc(g.tiktok)}" style="color:${accent};">TikTok</a>`);
  const foot = links.length ? `<p style="margin:14px 0 0;font-family:${sans};font-size:14px;color:#5E5648;">${links.join(' &nbsp;·&nbsp; ')}</p>` : '';
  const pre = d.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;color:${bg};">${esc(d.preheader)}</div>` : '';
  return `<!doctype html><html lang="${esc(d.language ?? 'en')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.subject ?? '')}</title></head><body style="margin:0;padding:0;background:${bg};">${pre}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${bg};"><tr><td align="center" style="padding:24px 14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;"><tr><td style="padding:8px 20px 28px;">${logo}${hero}${greeting}${body}${cta}${extras}${sig}${foot}</td></tr></table></td></tr></table></body></html>`;
}

export const PLACEHOLDER = /\[[^\]]{1,60}\]/;

// Frases que Dailin no usaría (aviso, no bloqueo).
export const BANNED = [
  'hope this email finds you well',
  'thrilled to leverage',
  'engaging content that resonates',
  'resonates with your audience',
  'leverage my expertise'
];

export function problems(d: Draft): { block: string[]; warn: string[] } {
  const block: string[] = [];
  const warn: string[] = [];
  const all = [d.subject, d.greeting, d.body, d.cta_text, d.signature, d.preheader].join('\n');
  if (!d.to_email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.to_email)) block.push('Falta un correo de destino válido');
  if (!d.subject?.trim()) block.push('Falta el asunto');
  if (!d.body?.trim()) block.push('Falta el texto');
  if (!d.from_email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.from_email)) block.push('Falta el remitente (correo)');
  if (!d.reply_to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.reply_to)) block.push('Falta el reply-to (donde te van a contestar)');
  if (PLACEHOLDER.test(all)) block.push('Quedan partes entre [corchetes] por llenar');
  const links = [d.cta_url, d.design?.portfolioUrl].filter(Boolean) as string[];
  if (links.some((l) => l.includes('/centro'))) block.push('Hay un enlace privado del Studio: usa solo el portafolio público');
  const low = all.toLowerCase();
  for (const b of BANNED) if (low.includes(b)) warn.push(`Suena genérico: "${b}"`);
  return { block, warn };
}
