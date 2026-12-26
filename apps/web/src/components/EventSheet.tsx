import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { recorded } from '../lib/paquete';
import { scriptsFor, cleanTitle, tipsOf, type ScriptRow } from '../lib/eventScripts';
import { parseScript, scenesOf } from '../lib/scriptSections';
import { detectType, recipeOf } from '../lib/recipes';
import { formulaOf } from '../lib/formulas';
import { editScript, postUrl } from '../lib/post';
import { findSlots } from '../lib/slots';
import { supabase } from '../lib/supabase';
import { scriptSaved } from '../lib/paquete';
import { WordBox } from './WordBox';
import { useToast } from '../lib/toast';
import { calChanged } from '../lib/notices';
import { archiveEvent, ARCHIVED, NOT_ARCHIVED } from '../lib/archive';
import { ScriptBody } from '../pages/Scripts';
import { PostSheet, type PostItem } from './PostSheet';
import '../pages/calendar.css';
import '../pages/studio.css';
import '../pages/scripts.css';
import { TypeTag } from './TypeTag';
import './event-sheet.css';

type Ev = PostItem & { piece_id: string | null };
type Piece = { id: string; title: string; hook: string | null; script: string | null; project_name: string | null };
const WORD: Record<string, string> = { shoot: 'Grabar', edit: 'Editar', post: 'Publicar', deadline: 'Entrega', follow_up: 'Seguimiento', other: 'Pendiente' };

/** Una pieza de tu calendario, abierta: qué decir, qué grabar y cómo se edita. Solo se marca como hecha con su botón. */
export function EventSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const toast = useToast();
  const [ev, setEv] = useState<Ev | null>(null);
  const [all, setAll] = useState<ScriptRow[]>([]);
  const [piece, setPiece] = useState<Piece | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [vals, setVals] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const [e, s] = await Promise.all([
      supabase.from('calendar_items').select('id,piece_id,title,kind,starts_at,done,notes,cover_path,video_url,caption,account_id,campaign_id').eq('id', id).maybeSingle(),
      supabase.from('scripts').select('id,title,hook,body,cta')
    ]);
    if (e.error || s.error || !e.data) return setError('No pude abrir esta pieza. Revisa tu internet y prueba otra vez.');
    const row = e.data as Ev;
    if (row.piece_id) {
      const p = await supabase.from('studio_pieces').select('id,title,hook,script,project_name').eq('id', row.piece_id).maybeSingle();
      setPiece((p.data as Piece | null) ?? null);
    }
    setAll(s.data as ScriptRow[]);
    setEv(row);
    setError('');
  }, [id]);
  useEffect(() => void load(), [load]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  if (ev?.kind === 'post') return <PostSheet item={ev} onClose={onClose} onChange={(x) => setEv({ ...ev, ...x })} />;

  const list = ev ? scriptsFor(ev.title, ev.notes, piece?.title ?? null, all) : [];
  const shown: ScriptRow[] = list.length || !piece?.script ? list : [{ id: '', title: piece.title, hook: piece.hook, body: piece.script, cta: null }];
  const tips = tipsOf(ev?.notes ?? null);

  async function done() {
    if (!ev) return;
    setBusy(true);
    const { error: e } = await supabase.from('calendar_items').update({ done: !ev.done }).eq('id', ev.id);
    setBusy(false);
    if (e) return toast('No se pudo guardar. Prueba otra vez.', 'error');
    if (ev.piece_id) recorded();
    calChanged();
    toast(ev.done ? 'Quedó pendiente otra vez.' : 'Hecho. Una menos.');
    onClose();
  }
  async function archive() {
    if (!ev) return;
    setBusy(true);
    const ok = await archiveEvent(ev.id);
    setBusy(false);
    toast(ok ? ARCHIVED : NOT_ARCHIVED, ok ? 'ok' : 'error');
    if (ok) onClose();
  }
  /** Llena los [espacios] del guion aquí mismo. */
  async function fill(s: ScriptRow, slots: string[]) {
    const put = (t: string | null) => slots.reduce((x, k) => {
      const v = (vals[`${s.id}${k}`] ?? '').trim();
      if (!v) return x;
      const y = x.split(k).join(v);
      return /NOMBRE/i.test(k) ? y.split('[producto]').join(v) : y;
    }, t ?? '');
    setBusy(true);
    const { error: e } = await supabase.from('scripts').update({ hook: put(s.hook) || null, body: put(s.body), cta: put(s.cta) || null }).eq('id', s.id);
    setBusy(false);
    if (e) return toast('No se pudo guardar. Prueba otra vez.', 'error');
    void scriptSaved(s.title, s.hook, false);
    toast('Guardado en tu guion.');
    await load();
  }
  /** Conecta un guion con este día: queda anotado para la próxima vez. */
  async function connect(title: string) {
    if (!ev || !title) return;
    const { error: e } = await supabase.from('calendar_items').update({ notes: [`Guion: "${title}"`, ev.notes ?? ''].filter(Boolean).join('\n') }).eq('id', ev.id);
    if (e) return toast('No se pudo conectar el guion.', 'error');
    await load();
  }

  const script = (s: ScriptRow, n: number) => {
    const scenes = scenesOf(s.body);
    const slots = findSlots(`${s.body}\n${s.hook ?? ''}\n${s.cta ?? ''}`).filter((k, _, a) => k !== '[producto]' || !a.some((x) => /NOMBRE/i.test(x)));
    const type = recipeOf(formulaOf(s.title)?.type ?? detectType([], [], `${s.title} ${s.body.slice(0, 400)}`));
    const written = parseScript(s.body).sections.some((x) => x.label === 'Edición');
    const extra = s.body.split('\n').filter((l) => /^(EN PANTALLA|NOTA|REQUIERE):/i.test(l.trim()));
    const filled = slots.some((k) => (vals[`${s.id}${k}`] ?? '').trim());
    return (
      <details key={s.id || s.title} className="ev-script" open={n === 0}>
        <summary>{shown.length > 1 && <small>Video {n + 1} de {shown.length}</small>}<b>{s.title}</b></summary>
        {s.id && slots.length > 0 && (
          <div className="ev-fill">
            <p><b>Llena esto antes de grabar</b></p>
            {slots.map((k) => <label key={k}>{k.replace(/^\[|\]$/g, '').toLowerCase().replace(/^./, (c) => c.toUpperCase())}<input value={vals[`${s.id}${k}`] ?? ''} onChange={(e) => setVals({ ...vals, [`${s.id}${k}`]: e.target.value })} /></label>)}
            <button type="button" className="btn dark small" disabled={busy || !filled} onClick={() => void fill(s, slots)}>Guardar en el guion</button>
          </div>
        )}
        {scenes.length > 1 ? (
          <>
            <h3>Guion y tomas</h3>
            <ol className="ev-scenes">
              {scenes.map((x, i) => <li key={i} className={x.say ? 'say' : ''}><small>{x.time} s · {x.label}</small><span><b>{x.say ? 'Di' : 'Graba'}:</b> {x.text}</span></li>)}
            </ol>
            {extra.map((l) => <p key={l} className="muted">{l}</p>)}
          </>
        ) : <ScriptBody body={s.body} cta={s.cta} />}
        <h3>Cómo se edita</h3>
        <p><b>{type.label}.</b>{written ? ' Los cortes, el texto y el sonido están arriba, en «Edición».' : ''} «Editar por mí» hace esto:</p>
        <ul>{type.does.slice(0, 4).map((d) => <li key={d}>{d}</li>)}</ul>
        <div className="actions">
          {s.id && <Link className="btn pink small" to={`/centro/teleprompter?s=${s.id}&rec=1`}>Grabar con teleprompter</Link>}
          {s.id && <Link className="btn ghost small" to={editScript(s.id)} onClick={onClose}>Editar guion</Link>}
          {ev?.kind === 'edit' && <Link className="btn dark small" to={piece?.project_name ? `/centro/montaje?p=${encodeURIComponent(piece.project_name)}` : '/centro/montaje'}>Abrir en Montaje</Link>}
        </div>
      </details>
    );
  };

  return createPortal(
    <div className="ps-back" role="dialog" aria-modal="true" aria-label="Tu pieza" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ps ev">
        <div className="ps-top">
          <div>
            {ev && <small className="ps-when">{WORD[ev.kind] ?? 'Pendiente'} · {new Date(ev.starts_at).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</small>}
            {ev && <TypeTag id={ev.piece_id} title={ev.title} />}
            <h2>{ev ? cleanTitle(ev.title) : 'Abriendo…'}</h2>
          </div>
          <button type="button" className="btn ghost small" onClick={onClose}>Cerrar</button>
        </div>
        {error && <div className="error">{error}</div>}
        {!ev && !error && <div className="skeleton" />}
        {ev && (
          <>
            {ev.piece_id && <Link className="btn ghost small" to={postUrl(ev.piece_id)} onClick={onClose}>Abrir su ficha</Link>}
            {tips && <div className="ev-tips">{tips.split('\n').map((l) => <p key={l}>{l}</p>)}</div>}
            {shown.map(script)}
            {shown.length === 0 && (ev.kind === 'shoot' || ev.kind === 'edit') && (
              <label className="ev-pick">
                Este día no tiene guion. Elige cuál es y queda conectado.
                <select value="" onChange={(e) => void connect(e.target.value)}>
                  <option value="">Elige un guion…</option>
                  {all.map((s) => <option key={s.id} value={s.title}>{s.title}</option>)}
                </select>
              </label>
            )}
            {shown.length > 0 && (
              <details className="wb-fold">
                <summary>¿Hay una palabra que no dices?</summary>
                <WordBox onDone={() => void load()} />
              </details>
            )}
            <button type="button" className={ev.done ? 'btn ghost' : 'btn dark'} disabled={busy} onClick={() => void done()}>{ev.done ? 'Marcar como pendiente' : ev.kind === 'shoot' ? 'Ya lo grabé' : ev.kind === 'edit' ? 'Ya lo edité' : 'Ya lo hice'}</button>
            {ev.piece_id && !ev.done && <button type="button" className="btn ghost" disabled={busy} onClick={() => void archive()}>No lo voy a hacer: archivar</button>}
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
