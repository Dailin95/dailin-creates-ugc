import { SALE } from './edicion';
import type { CSSProperties } from 'react';
import type { LinksData } from '../components/LinksView';
import { loadWorks, type Work } from './mediakit';
import { EMPTY_CONTENT, handle, localize, mediaUrl, readContent, type Socials } from './portfolio';
import { PAGE_LOOK, lastLook, onColor, typeVars } from './site';
import { supabase } from './supabase';

type Row = { headline: string | null; bio: string | null; contact_email: string | null; socials: Socials | null; sections: unknown };
export type LinksRaw = { row: Row | null; works: Work[]; kit: boolean; chapter: string };

/** Todo sale de lo que ya está publicado: al cambiar el portafolio cambia aquí también. */
export async function loadLinksRaw(): Promise<LinksRaw> {
  const [p, works, k, s] = await Promise.all([
    supabase.from('portfolio_settings').select('headline,bio,contact_email,socials,sections').eq('is_published', true).maybeSingle(),
    loadWorks(),
    supabase.from('media_kits').select('language').eq('is_published', true),
    // Los capítulos que ya tienen video, por el nombre de su archivo. El último es el que se enseña.
    supabase.from('portfolio_items').select('media_path').eq('is_published', true).eq('media_kind', 'video').like('category', 'Serie%')
  ]);
  const eps = ((s.data ?? []) as { media_path: string | null }[]).map((x) => x.media_path ?? '').filter((x) => /^site\/.*ep\d+\.mp4$/.test(x));
  const num = (x: string) => Number(/ep(\d+)\.mp4$/.exec(x)?.[1] ?? 0);
  const last = eps.sort((a, b) => num(b) - num(a))[0];
  return { row: p.data as Row | null, works, kit: Boolean(k.data?.length), chapter: last ? mediaUrl(last.replace('.mp4', '.webp')) : '' };
}

export function linksData(raw: LinksRaw | null, lang: 'es' | 'en'): { data: LinksData; look: CSSProperties } {
  const row = raw?.row;
  const c = localize(row ? readContent(row.sections) : EMPTY_CONTENT, row?.headline ?? null, row?.bio ?? null, lang);
  const w = row ? { bg: c.hero.bg, accent: c.site.accent, foot: c.hero.style === 'estante' ? PAGE_LOOK.estante.foot : c.hero.bg } : lastLook();
  const hid = c.site.hide.includes('services');
  return {
    data: {
      email: row?.contact_email ?? '', bio: c.bio, portrait: SALE ? (c.portrait ? mediaUrl(c.portrait) : '') : mediaUrl('site/retrato-links.webp'), kit: raw?.kit ?? false,
      price: hid ? '' : c.packages.find((p) => p.price)?.price ?? '', works: raw?.works ?? [], chapter: c.site.hide.includes('ai') ? '' : raw?.chapter ?? '',
      demo: c.site.hide.includes('web') ? undefined : c.projects.find((p) => !p.hidden && p.cover), ig: handle(row?.socials?.instagram), tt: handle(row?.socials?.tiktok)
    },
    look: { ...typeVars(c.site.type), '--cream': c.site.paper, '--ink': c.site.ink, '--g': w.accent, '--on-g': onColor(w.accent), '--foot': w.foot, '--sky': w.bg } as CSSProperties
  };
}
