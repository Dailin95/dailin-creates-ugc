import { EMPTY_HERO, EMPTY_SITE, readHero, readSite, type HeroCfg, type SiteCfg } from './site';
import { EMPTY_EN, faqToText, handle, lines, packagesToText, readContent, readProjects, textToFaq, textToPackages, writeContent, type Project } from './portfolio';

/** Borrador del portafolio tal como se edita en el centro (todo texto). */
export type DraftForm = {
  display_name: string;
  headline: string;
  bio: string;
  contact_email: string;
  instagram: string;
  tiktok: string;
  kicker: string;
  portrait: string;
  about_photo: string;
  specialties: string;
  formats: string;
  services: string;
  packages: string;
  process: string;
  faq: string;
  en_headline: string;
  en_bio: string;
  en_kicker: string;
  en_specialties: string;
  en_formats: string;
  en_services: string;
  en_packages: string;
  en_process: string;
  en_faq: string;
  projects: Project[];
  hero: HeroCfg;
  site: SiteCfg;
  is_published: boolean;
};

export const EMPTY_FORM: DraftForm = { display_name: '', headline: '', bio: '', contact_email: '', instagram: '', tiktok: '', kicker: '', portrait: '', about_photo: '', specialties: '', formats: '', services: '', packages: '', process: '', faq: '', en_headline: '', en_bio: '', en_kicker: '', en_specialties: '', en_formats: '', en_services: '', en_packages: '', en_process: '', en_faq: '', projects: [], hero: EMPTY_HERO, site: EMPTY_SITE, is_published: false };

export type SettingsRow = {
  display_name: string | null;
  headline: string | null;
  bio: string | null;
  contact_email: string | null;
  socials: { instagram?: string; tiktok?: string } | null;
  sections: unknown;
  is_published?: boolean;
};

/** Fila publicada -> formulario. */
export function rowToForm(d: SettingsRow): DraftForm {
  const c = readContent(d.sections);
  return {
    display_name: d.display_name ?? '',
    headline: d.headline ?? '',
    bio: d.bio ?? '',
    contact_email: d.contact_email ?? '',
    instagram: d.socials?.instagram ?? '',
    tiktok: d.socials?.tiktok ?? '',
    kicker: c.kicker,
    portrait: c.portrait,
    about_photo: c.about_photo,
    specialties: c.specialties.join('\n'),
    formats: c.formats.join('\n'),
    services: c.services.join('\n'),
    packages: packagesToText(c.packages),
    process: c.process.join('\n'),
    faq: faqToText(c.faq),
    en_headline: c.en.headline,
    en_bio: c.en.bio,
    en_kicker: c.en.kicker,
    en_specialties: c.en.specialties.join('\n'),
    en_formats: c.en.formats.join('\n'),
    en_services: c.en.services.join('\n'),
    en_packages: packagesToText(c.en.packages),
    en_process: c.en.process.join('\n'),
    en_faq: faqToText(c.en.faq),
    projects: c.projects,
    hero: c.hero,
    site: c.site,
    is_published: Boolean(d.is_published)
  };
}

/** Formulario -> columnas de portfolio_settings (lo que lee la página pública). */
export function formToRow(f: DraftForm) {
  return {
    display_name: f.display_name.trim() || null,
    headline: f.headline.trim() || null,
    bio: f.bio.trim() || null,
    contact_email: f.contact_email.trim() || null,
    socials: { instagram: handle(f.instagram), tiktok: handle(f.tiktok) },
    sections: writeContent({ kicker: f.kicker.trim(), portrait: f.portrait, about_photo: f.about_photo ?? '', specialties: lines(f.specialties), formats: lines(f.formats), services: lines(f.services), packages: textToPackages(f.packages), projects: readProjects(f.projects), process: lines(f.process), faq: textToFaq(f.faq), en: {
      ...EMPTY_EN,
      headline: (f.en_headline ?? '').trim(),
      bio: (f.en_bio ?? '').trim(),
      kicker: (f.en_kicker ?? '').trim(),
      specialties: lines(f.en_specialties ?? ''),
      formats: lines(f.en_formats ?? ''),
      services: lines(f.en_services ?? ''),
      packages: textToPackages(f.en_packages ?? ''),
      process: lines(f.en_process ?? ''),
      faq: textToFaq(f.en_faq ?? '')
    }, hero: readHero(f.hero), site: readSite(f.site) })
  };
}

/** Borrador guardado -> formulario completo (los borradores viejos no traen portada ni secciones). */
export const fullDraft = (c: Partial<DraftForm>): DraftForm => ({ ...EMPTY_FORM, ...c, projects: readProjects(c.projects), hero: readHero(c.hero), site: readSite(c.site) });

/** Firma para saber si el borrador difiere de lo publicado. */
export const sig = (f: DraftForm): string => JSON.stringify({ ...f, is_published: false });
