import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { recorded as announce } from '../lib/paquete';
import { supabase } from '../lib/supabase';
import { outfitFor } from '../lib/outfit';
import { connectDrive, driveConnected, silentDrive } from '../lib/drive';
import { clearSaved, queueClip, retryClips, useClipQueue } from '../lib/clipqueue';
import { isReady, loadTakes, localDay, pickFor, prepOf, projectOf, shotsOf, type Take } from '../lib/record';
import { useToast } from '../lib/toast';
import { ShotPics } from '../components/ShotPics';
import { RecordStudio } from './RecordStudio';
import '../components/now.css';

const TIMES = [30, 60, 90];
const KEY = 'dc-session';
/** Sesión en curso: se guarda en el teléfono para seguir donde ibas el mismo día. */
type Run = { day: string; ids: string[]; at: number; takes: Record<string, number>; marked: string[] };

function readRun(): Run | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Run | null;
    return r && r.day === localDay() && Array.isArray(r.ids) && r.ids.length > 0 && r.takes && Array.isArray(r.marked) ? r : null;
  } catch {
    return null;
  }
}

export function Sesion() {
  const toast = useToast();
  const [params] = useSearchParams();
  const ids = params.get('ids');
  const wantT = Number(params.get('t'));
  const [all, setAll] = useState<Take[] | null>(null);
  const [error, setError] = useState('');
  const [time, setTime] = useState(TIMES.includes(wantT) ? wantT : 60);
  const [tipo, setTipo] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [run, setRunRaw] = useState<Run | null>(readRun);
  const [drive, setDrive] = useState(driveConnected());
  const [busy, setBusy] = useState(false);
  const queue = useClipQueue();

  const setRun = (r: Run | null) => {
    setRunRaw(r);
    try {
      if (r) localStorage.setItem(KEY, JSON.stringify(r));
      else localStorage.removeItem(KEY);
    } catch {
      /* sin almacenamiento: solo dura mientras la pantalla está abierta */
    }
  };

  useEffect(() => {
    void silentDrive().then((ok) => setDrive(ok || driveConnected())).catch(() => undefined);
    loadTakes()
      .then((l) => {
        setAll(l);
        const wanted = (ids ?? '').split(',').filter(Boolean);
        const one = l.filter((t) => wanted.includes(t.id) && isReady(t));
        const first = one[0] ?? l.find(isReady);
        if (!first) return;
        setTipo(first.tipo);
        setChosen(one.length ? one.filter((t) => t.tipo === first.tipo).map((t) => t.id) : pickFor(l.filter((t) => isReady(t) && t.tipo === first.tipo), TIMES.includes(wantT) ? wantT : 60).map((t) => t.id));
      })
      .catch(() => setError('No pude cargar tus guiones. Revisa tu internet y toca «Actualizar» arriba.'));
    // Solo al entrar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ready = useMemo(() => (all ?? []).filter(isReady), [all]);
  const tipos = Array.from(new Set(ready.map((t) => t.tipo)));
  const list = ready.filter((t) => t.tipo === tipo);
  const picked = chosen.map((id) => ready.find((t) => t.id === id)).filter((t): t is Take => Boolean(t));
  const total = picked.reduce((a, t) => a + t.minutes, 0);
  const notReady = (all ?? []).length - ready.length;

  const fill = (tp: string, m: number) => {
    setTipo(tp);
    setTime(m);
    setChosen(pickFor(ready.filter((t) => t.tipo === tp), m).map((t) => t.id));
  };

  async function connect() {
    try {
      await connectDrive();
      setDrive(true);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  const uploads = queue.length > 0 && (
    <section className="card" aria-label="Videos guardándose">
      <h2>{queue.some((c) => c.state === 'wait' || c.state === 'up') ? 'Guardando en Drive' : queue.some((c) => c.state === 'error') ? 'Falta guardar' : 'Guardado en Drive'}</h2>
      {queue.some((c) => c.state !== 'done') && <p className="muted">No cierres la app hasta que termine. Puedes seguir grabando.</p>}
      <ul className="ses-up">
        {queue.map((c) => (
          <li key={c.id}>
            {c.state === 'done' ? '✓ ' : ''}{c.title}
            {c.state === 'wait' && ' · en espera'}
            {c.state === 'up' && <progress value={c.progress} max={1} aria-label={`Subiendo ${c.title}`} />}
            {c.error && <div className="error">{c.error}</div>}
            {c.state === 'error' && <SaveLink file={c.file} name={projectOf(c.title)} />}
          </li>
        ))}
      </ul>
      {queue.some((c) => c.state === 'error') && (
        <button type="button" className="btn dark small" onClick={() => (driveConnected() ? retryClips() : void connect().then(() => driveConnected() && retryClips()))}>Reintentar</button>
      )}
    </section>
  );

  // ——— Grabando ———
  if (run) {
    const cur = run.at < run.ids.length ? (all ?? []).find((t) => t.id === run.ids[run.at]) : undefined;
    const move = (p: Partial<Run>) => setRun({ ...run, ...p });
    const recorded = (id: string) => (run.takes[id] ?? 0) > 0 || run.marked.includes(id);
    const bar = (
      <div className="ses-bar" role="img" aria-label={`Video ${Math.min(run.at + 1, run.ids.length)} de ${run.ids.length}`}>
        {run.ids.map((id, i) => <i key={id} className={recorded(id) ? 'ok' : i === run.at ? 'now-i' : ''} />)}
      </div>
    );

    if (run.at >= run.ids.length) {
      const n = run.ids.filter(recorded).length;
      return (
        <>
          <h1 className="h1">{n === 0 ? 'Sesión terminada' : n === 1 ? 'Grabaste 1 video' : `Grabaste ${n} videos`}</h1>
          <p className="lead">{n === 0 ? 'Los guiones siguen en su lugar para otro día.' : queue.some((c) => c.state !== 'done') ? 'Pasan a Edición en cuanto terminen de guardarse.' : 'Ya están en Edición. Lo que sigue es montarlos.'}</p>
          {bar}
          {uploads}
          <div className="actions">
            {n > 0 && <Link className="btn pink" to="/centro/montaje">Ir a Montaje</Link>}
            <button type="button" className="btn ghost" onClick={() => { setRun(null); clearSaved(); void loadTakes().then((l) => { setAll(l); setChosen([]); }).catch(() => undefined); }}>Otra sesión</button>
          </div>
        </>
      );
    }
    if (!all && !error) return <div className="skeleton" />;
    if (!cur || !cur.script)
      return (
        <>
          <h1 className="h1">Sesión de grabación</h1>
          {bar}
          {error ? <div className="error">{error}</div> : <div className="empty">Este video ya no está para grabar: lo cambiaste de etapa en otra pantalla.</div>}
          {!error && <button type="button" className="btn pink" onClick={() => move({ at: run.at + 1 })}>Seguir</button>}
          {uploads}
        </>
      );

    const n = run.takes[cur.id] ?? 0;
    const shots = shotsOf(cur.script.body);
    const prep = prepOf(cur.script.body);
    const lastOne = run.at === run.ids.length - 1;
    const nextLabel = lastOne ? 'Terminar la sesión' : 'Siguiente video';
    const add = (file: File) => queueClip({ file, project: projectOf(cur.title), pieceId: cur.id, ideaId: cur.script?.idea_id ?? null, title: cur.title });
    const mark = async () => {
      setBusy(true);
      const { error: e } = await supabase.from('studio_pieces').update({ status: 'edit' }).eq('id', cur.id).in('status', ['script', 'shoot']);
      setBusy(false);
      if (e) return toast('No se pudo guardar.', 'error');
      announce();
      return move({ marked: [...run.marked, cur.id], at: run.at + 1 });
    };
    return (
      <>
        <p className="muted">Video {run.at + 1} de {run.ids.length}</p>
        <h1 className="h1" style={{ marginBottom: 14, overflowWrap: 'anywhere' }}>{cur.title}</h1>
        {bar}
        <RecordStudio key="ses" onSaved={() => undefined} session={{ script: cur.script, first: n === 0, onClip: (f) => { add(f); move({ takes: { ...run.takes, [cur.id]: n + 1 } }); } }} />
        {n > 0 && (
          <button type="button" className="btn dark" style={{ width: '100%', marginBottom: 14 }} onClick={() => move({ at: run.at + 1 })}>
            {nextLabel} ({n === 1 ? '1 toma lista' : `${n} tomas listas`})
          </button>
        )}
        {(shots.length > 0 || prep) && (
          <section className="card">
            <h2>Tomas de este video</h2>
            <ShotPics piece={cur.id} />
            {prep && <p className="muted">{prep}</p>}
            {shots.length > 0 && <ol className="ses-shots">{shots.map((s, i) => <li key={i}>{s}</li>)}</ol>}
          </section>
        )}
        {uploads}
        <section className="card">
          <h2>¿Grabaste con la cámara del teléfono?</h2>
          <div className="actions">
            <label className="btn ghost small" style={{ cursor: 'pointer' }}>
              Subir mis tomas
              <input type="file" accept="video/*" multiple style={{ display: 'none' }} onChange={(e) => { const fs = Array.from(e.target.files ?? []); fs.forEach(add); if (fs.length) move({ takes: { ...run.takes, [cur.id]: n + fs.length } }); e.target.value = ''; }} />
            </label>
            {n === 0 && <button type="button" className="btn ghost small" disabled={busy} onClick={() => void mark()}>Ya lo grabé</button>}
          </div>
        </section>
        <div className="actions">
          {n === 0 && <button type="button" className="btn ghost small" onClick={() => move({ at: run.at + 1 })}>Saltar este</button>}
          {!lastOne && <button type="button" className="btn ghost small" onClick={() => move({ at: run.ids.length })}>Terminar aquí</button>}
        </div>
      </>
    );
  }

  // ——— Preparación ———
  const tip = picked[0] ? outfitFor(picked[0].title) : null;
  return (
    <>
      <h1 className="h1">Sesión de grabación</h1>
      <p className="lead">Varios videos seguidos con la misma ropa y en el mismo lugar.</p>
      {uploads}
      {error && <div className="error">{error}</div>}
      {!all && !error && <div className="skeleton" />}
      {all && ready.length === 0 && (
        <div className="empty">No hay guiones listos para grabar. Pasa una pieza a guion desde <Link to="/centro/publicaciones"><u>Publicaciones</u></Link>.</div>
      )}
      {ready.length > 0 && (
        <>
          <div className="ses-opts" role="group" aria-label="Tipo de video">
            {tipos.map((t) => (
              <button key={t} type="button" className={`chip-btn${t === tipo ? ' on' : ''}`} aria-pressed={t === tipo} onClick={() => fill(t, time)}>
                {t} ({ready.filter((x) => x.tipo === t).length})
              </button>
            ))}
          </div>
          <div className="ses-opts" role="group" aria-label="Tiempo">
            {TIMES.map((m) => (
              <button key={m} type="button" className={`chip-btn${m === time ? ' on' : ''}`} aria-pressed={m === time} onClick={() => fill(tipo, m)}>
                {m} min
              </button>
            ))}
          </div>
          <section className="card">
            <h2>{picked.length === 1 ? '1 video' : `${picked.length} videos`}{picked.length > 0 && `, unos ${total} min`}</h2>
            <ul className="ses-list">
              {[...picked, ...list.filter((t) => !chosen.includes(t.id))].map((t) => (
                <li key={t.id}>
                  <label>
                    <input type="checkbox" checked={chosen.includes(t.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, t.id] : chosen.filter((x) => x !== t.id))} />
                    <span>
                      <b>{t.title}</b>
                      <small>unos {t.minutes} min{t.script?.language === 'en' ? ' · en inglés' : ''}{t.day === localDay() ? ' · en tu plan de hoy' : ''}</small>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
          {tip && (
            <section className="card ses-prep">
              <h2>Antes de empezar</h2>
              <p><b>Ropa:</b> {tip.ropa}</p>
              <p><b>Lugar:</b> {tip.toma}</p>
              {!drive && (
                <>
                  <p><b>Drive:</b> conéctalo ahora para que los videos se guarden solos.</p>
                  <button type="button" className="btn ghost small" onClick={() => void connect()}>Conectar Drive</button>
                </>
              )}
            </section>
          )}
          <button type="button" className="btn pink" style={{ width: '100%', minHeight: 56 }} disabled={picked.length === 0} onClick={() => { setRun({ day: localDay(), ids: picked.map((t) => t.id), at: 0, takes: {}, marked: [] }); window.scrollTo(0, 0); }}>
            Empezar
          </button>
          {notReady > 0 && (
            <p className="muted" style={{ marginTop: 14 }}>
              {notReady === 1 ? 'Hay 1 pieza más' : `Hay ${notReady} piezas más`} sin guion completo. Termina de escribir en <Link to="/centro/publicaciones"><u>Publicaciones</u></Link> o <Link to="/centro/guiones"><u>Guiones</u></Link>.
            </p>
          )}
        </>
      )}
    </>
  );
}

/** Si Drive falla, el video se puede guardar en el teléfono. */
function SaveLink({ file, name }: { file: File; name: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return <a href={url} download={`${name}.${file.name.split('.').pop() ?? 'mp4'}`}>Guardar en el teléfono</a>;
}
