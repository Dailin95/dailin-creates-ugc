import { useState } from 'react';
import { coverUrl, type PostItem } from './PostSheet';
import type { Look } from '../lib/mesextra';
import { nichoOf, PAPEL } from '../lib/nicho';
import { usePieceType, type PieceType } from '../lib/piecetype';

const MARK: Record<PieceType, string> = { reel: 'M8 5l11 7-11 7z', carrusel: 'M9 3h12v12H9zM5 9H3v12h12v-2', slideshow: 'M9 3h12v12H9zM5 9H3v12h12v-2', post: '' };

/** Un post como se verá: su portada, o el papel de su nicho con el texto de portada mientras no la tenga. */
export function PostTile({ post, look, badge }: { post: PostItem; look: Look; badge?: string }) {
  const [bad, setBad] = useState(false);
  const type = usePieceType()({ id: post.piece_id, title: post.title });
  const n = nichoOf(look.title, post.caption ?? '');
  const src = coverUrl(post.cover_path) || look.thumb;
  const size = look.text.length > 70 ? ' long' : look.text.length > 34 ? ' mid' : '';
  return (
    <span className={`pt n-${n}${src && !bad ? ' pic' : ''}`} style={{ background: PAPEL[n].bg }}>
      {src && !bad ? <img src={src} alt="" loading="lazy" onError={() => setBad(true)} /> : <span className={`pt-text${size}`}>{look.text}</span>}
      {type && MARK[type] && <svg className="pt-mark" viewBox="0 0 24 24" aria-hidden="true"><path d={MARK[type]} fill={type === 'reel' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" /></svg>}
      {badge && <span className="pt-badge">{badge}</span>}
    </span>
  );
}
