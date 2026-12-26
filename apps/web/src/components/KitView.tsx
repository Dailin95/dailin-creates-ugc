import { useState, type ReactNode } from 'react';
import { handle, mediaUrl } from '../lib/portfolio';
import { T, isVideo, lines, type About, type Kit, type Lang } from '../lib/mediakit';
import '../pages/mediakit.css';

/** Una foto o video del kit. Si el archivo ya no existe no deja un hueco en la página. */
function Media({ path, about }: { path: string; about?: About[string] }) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const src = mediaUrl(path);
  // Los videos incluidos en el sitio llevan su portada con el mismo nombre.
  const poster = path.startsWith('site/') ? src.replace(/\.\w+$/, '.webp') : undefined;
  return (
    <figure>
      {isVideo(path) ? <video src={src} poster={poster} controls playsInline preload="metadata" aria-label={about?.title} onError={() => setGone(true)} /> : <img src={src} alt={about?.title ?? ''} onError={() => setGone(true)} />}
      {about && <figcaption><b>{about.title}</b>{about.note && <span>{about.note}</span>}</figcaption>}
    </figure>
  );
}

/** El media kit, igual en la vista previa del Centro y en su enlace público. Lo vacío no sale. */
export function KitView({ name, kit, lang, about = {}, as: H = 'h2' }: { name: string; about?: About; kit: Kit; lang: Lang; as?: 'h1' | 'h2' }) {
  const t = T[lang];
  const S = H === 'h1' ? 'h2' : 'h3';
  const block = (h: string, body: string, list?: boolean) => {
    const ls = lines(body);
    return ls.length > 0 && <section><S>{h}</S>{list ? <ul>{ls.map((x) => <li key={x}>{x}</li>)}</ul> : ls.map((x) => <p key={x}>{x}</p>)}</section>;
  };
  const ig = handle(kit.instagram);
  const tt = handle(kit.tiktok);
  const contact: ReactNode[] = [];
  if (kit.email) contact.push(<p key="m"><a href={`mailto:${kit.email}`}>{kit.email}</a></p>);
  if (ig) contact.push(<p key="i">Instagram <a href={`https://instagram.com/${ig}`} target="_blank" rel="noreferrer">@{ig}</a></p>);
  if (tt) contact.push(<p key="t">TikTok <a href={`https://tiktok.com/@${tt}`} target="_blank" rel="noreferrer">@{tt}</a></p>);
  return (
    <article className="mk-preview">
      <small>{t.kit}</small>
      <H className="mk-name">{name}</H>
      {kit.intro && <p className="mk-intro">{kit.intro}</p>}
      {block(t.niches, kit.niches, true)}
      {block(t.services, kit.services, true)}
      {block(t.languages, kit.languages)}
      {block(t.audience, kit.audience)}
      {block(t.rates, kit.rates)}
      {kit.media.length > 0 && <div className="mk-gallery">{kit.media.map((m) => <Media key={m} path={m} about={about[m]} />)}</div>}
      {contact.length > 0 && <section><S>{t.contact}</S>{contact}</section>}
    </article>
  );
}
