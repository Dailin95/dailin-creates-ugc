import { faqToText, handle, lines, packagesToText, readContent, textToFaq, textToPackages, writeContent } from './portfolio';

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
  specialties: string;
  formats: string;
  services: string;
  packages: string;
  process: string;
  faq: string;
  is_published: boolean;
};

export const EMPTY_FORM: DraftForm = { display_name: '', headline: '', bio: '', contact_email: '', instagram: '', tiktok: '', kicker: '', portrait: '', specialties: '', formats: '', services: '', packages: '', process: '', faq: '', is_published: false };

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
    specialties: c.specialties.join('\n'),
    formats: c.formats.join('\n'),
    services: c.services.join('\n'),
    packages: packagesToText(c.packages),
    process: c.process.join('\n'),
    faq: faqToText(c.faq),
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
    sections: writeContent({ kicker: f.kicker.trim(), portrait: f.portrait, specialties: lines(f.specialties), formats: lines(f.formats), services: lines(f.services), packages: textToPackages(f.packages), process: lines(f.process), faq: textToFaq(f.faq) })
  };
}

/** Firma para saber si el borrador difiere de lo publicado. */
export const sig = (f: DraftForm): string => JSON.stringify({ ...f, is_published: false });
