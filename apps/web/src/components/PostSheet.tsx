import { shrinkImage } from '../lib/shrink';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePieceType, useReelOf } from '../lib/piecetype';
import { postUrl } from '../lib/post';
import { createPortal } from 'react-dom';
import { mediaUrl, webUrl } from '../lib/portfolio';
import { supabase } from '../lib/supabase';
import { archiveEvent, ARCHIVED, NOT_ARCHIVED } from '../lib/archive';
import { TypeTag } from './TypeTag';
import { useToast } from '../lib/toast';
import { useAccounts } from '../lib/accounts';
import { AccountPick } from './AccountPick';
import '../pages/calendar.css';

export type PostItem = {
  id: string;
  piece_id?: string | null;
  title: string;
  kind: string;
  starts_at: string;
  done: boolean;
  notes: string | null;
  cover_path: string | null;
  video_url: string | null;
  caption: string | null;
  account_id: string | null;
  campaign_id?: string | null;
};

/** `site/…` es una imagen que viene con la app; lo demás vive en tu espacio de la nube. */
export const coverUrl = (path: string | null) => (path ? mediaUrl(path) : '');

// Convierte un link de Drive en link de descarga directa; otros links se dejan igual.
export function downloadLink(url: string): string {
  const m = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/) ?? url.match(/drive\.google\.com\/open\?id=([^&#]+)/);
  return m ? `https://drive.google.com/uc?export=download&id=${m[1]}` : url;
}

async function saveFromUrl(url: string, name: string) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('http');
    const blob = await r.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}

function saveText(text: string, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'publicacion';

export function PostSheet({ item, onClose, onChange, onArchived }: { item: PostItem; onClose: () => void; onArchived?: () => void; onChange: (it: PostItem) => void }) {
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState(item.caption ?? '');
  const [video, setVideo] = useState(item.video_url ?? '');
  const [busy, setBusy] = useState(false);
  const accounts = useAccounts();
  const cover = coverUrl(item.cover_path);
  const when = new Date(item.starts_at).toLocaleString('es', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

  async function patch(p: Partial<PostItem>) {
    const { error } = await supabase.from('calendar_items').update(p).eq('id', item.id);
    if (error) {
      toast('No se pudo guardar', 'error');
      return false;
    }
    onChange({ ...item, caption, video_url: video || null, ...p });
    return true;
  }

  async function upload(f: File) {
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const uid = u.user?.id;
    if (!uid) {
      setBusy(false);
      toast('Sesión no encontrada', 'error');
      return;
    }
    f = await shrinkImage(f, 1600);
    const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${uid}/posts/${Date.now()}.${ext || 'jpg'}`;
    const { error } = await supabase.storage.from('portfolio').upload(path, f, { contentType: f.type || undefined });
    if (error) {
      setBusy(false);
      toast('No se pudo subir la portada', 'error');
      return;
    }
    await patch({ cover_path: path });
    setBusy(false);
    toast('Portada guardada');
  }

  async function copy(text: string, ok: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(ok);
    } catch {
      toast('No se pudo copiar', 'error');
    }
  }

  async function archive() {
    // Lo que acaba de escribir se guarda antes: el archivo copia lo que hay en el calendario.
    if ((caption !== (item.caption ?? '') || vUrl !== (item.video_url ?? '')) && !(await patch({ caption, video_url: vUrl || null }))) return;
    const ok = await archiveEvent(item.id);
    toast(ok ? ARCHIVED : NOT_ARCHIVED, ok ? 'ok' : 'error');
    if (!ok) return;
    onArchived?.();
    onClose();
  }

  const reel = useReelOf(item.title);
  const type = usePieceType()({ id: item.piece_id, title: item.title });
  const vUrl = video.trim();
  // Solo se abre un enlace web de verdad (https), nunca otro texto escrito en la casilla.
  const go = webUrl(vUrl);

  return createPortal(
    <div className="ps-back" role="dialog" aria-modal="true" aria-label="Publicación" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ps">
        <div className="ps-top">
          <div>
            <small className="ps-when">{when}</small>
            <TypeTag id={item.piece_id} title={item.title} />
            <h2>{item.title}</h2>
          </div>
          <button type="button" className="btn ghost small" onClick={onClose}>Cerrar</button>
        </div>

        <div className="ps-grid">
          <div className="ps-cover">
            {cover ? <img src={cover} alt={`Portada de ${item.title}`} /> : <div className="ps-empty">Sin portada todavía</div>}
            <input ref={file} type="file" accept="image/*" hidden style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload(f); }} />
            <div className="ps-row">
              <button type="button" className="btn pink small" disabled={busy} onClick={() => file.current?.click()}>{cover ? 'Cambiar portada' : 'Subir portada'}</button>
              {cover && <button type="button" className="btn dark small" onClick={() => void saveFromUrl(cover, `portada-${slug(item.title)}.${(item.cover_path ?? 'x.jpg').split('.').pop()}`)}>Descargar portada</button>}
            </div>
          </div>

          <div className="ps-info">
            {item.piece_id && <div className="ps-row"><Link className="btn ghost small" to={postUrl(item.piece_id)} onClick={onClose}>Abrir su ficha</Link></div>}
            {reel && <div className="ps-row"><Link className="btn pink small" to={`/centro/reutilizar?p=${reel}`} onClick={onClose}>{type === 'post' ? 'Abrir el post ya hecho' : 'Abrir el carrusel ya hecho'}</Link></div>}
            {item.piece_id && type === 'reel' && <div className="ps-row"><Link className="btn pink small" to={`/centro/reutilizar?p=${item.piece_id}`} onClick={onClose}>Ver su post y su carrusel</Link></div>}
            <AccountPick accounts={accounts} value={item.account_id ?? ''} onChange={(id) => void patch({ account_id: id || null })} />
            <label>
              Texto de la publicación
              <textarea rows={8} value={caption} placeholder="Escribe aquí el texto que vas a publicar" onChange={(e) => setCaption(e.target.value)} onBlur={() => caption !== (item.caption ?? '') && void patch({ caption })} />
            </label>
            <div className="ps-row">
              <button type="button" className="btn dark small" disabled={!caption} onClick={() => void copy(caption, 'Texto copiado')}>Copiar texto</button>
              <button type="button" className="btn ghost small" disabled={!caption} onClick={() => saveText(caption, `texto-${slug(item.title)}.txt`)}>Descargar texto</button>
            </div>

            <label>
              Link del archivo (Drive u otro)
              <input type="url" inputMode="url" value={video} placeholder="https://drive.google.com/…" onChange={(e) => setVideo(e.target.value)} onBlur={() => vUrl !== (item.video_url ?? '') && void patch({ video_url: vUrl || null })} />
            </label>
            <div className="ps-row">
              <a className={`btn pink small${go ? '' : ' off'}`} href={go || undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!go}>Abrir archivo</a>
              <a className={`btn dark small${go ? '' : ' off'}`} href={go ? downloadLink(go) : undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!go}>Descargar archivo</a>
              <button type="button" className="btn ghost small" disabled={!vUrl} onClick={() => void copy(vUrl, 'Link copiado')}>Copiar link</button>
            </div>

            <button type="button" className="btn ghost small ps-done" onClick={() => void patch({ done: !item.done })}>
              {item.done ? 'Marcada como publicada · deshacer' : 'Marcar como publicada'}
            </button>
            {!item.done && !item.campaign_id && <button type="button" className="btn ghost small ps-done" onClick={() => void archive()}>No lo voy a publicar: archivar</button>}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
