import { useState, type ReactNode } from 'react';
import { handle } from '../lib/portfolio';
import { T, isVideo, lines, pubUrl, type Kit, type Lang } from '../lib/mediakit';
import '../pages/mediakit.css';

/** Una foto o video del kit. Si el archivo ya no existe no deja un hueco en la página. */
function Media({ path }: { path: string }) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const src = pubUrl(path);
  return isVideo(path) ? <video src={src} controls playsInline preload="metadata" onError={() => setGone(true)} /> : <img src={src} alt="" onError={() => setGone(true)} />;
}

/** El media kit, igual en la vista previa del Centro y en su enlace público. Lo vacío no sale. */
export function KitView({ name, kit, lang, as: H = 'h2' }: { name: string; kit: Kit; lang: Lang; as?: 'h1' | 'h2' }) {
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
      {kit.media.length > 0 && <div className="mk-gallery">{kit.media.map((m) => <Media key={m} path={m} />)}</div>}
      {contact.length > 0 && <section><S>{t.contact}</S>{contact}</section>}
    </article>
  );
}
