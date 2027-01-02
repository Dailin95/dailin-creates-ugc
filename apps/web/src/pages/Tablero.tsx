import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Pic, useBoards } from '../components/ShotPics';
import { FORMULAS, fromFormula, saveFormula, type Formula } from '../lib/formulas';
import { uid } from '../lib/mediastore';
import { loadTakes, localDay, shotsOf, type Take } from '../lib/record';
import { supabase } from '../lib/supabase';
import { addBoard, changeBoard, dropBoard, followCalendar, isSaved, keepPhoto, takeDrops } from '../lib/tablero';
import { dayName, daysOf, dropCell, kindOf, KINDS, moveCell, newBoard, patchCell, rowOf, SEARCH, searchWords, shift, toCell, type Board, type Cell, type Row } from '../lib/tomas';
import { useToast } from '../lib/toast';

type Open = { cell: string } | { row: string } | { make: true } | null;
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

/** Hoja encima de la pantalla. `<dialog>` trae el foco, la tecla Esc y el fondo. */
function Sheet({ title, close = 'Listo', onClose, children }: { title: string; close?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    document.documentElement.classList.add('tb-lock');
    return () => {
      document.documentElement.classList.remove('tb-lock');
      d?.close();
    };
  }, []);
  return (
    <dialog ref={ref} className="tb-sheet form" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="tb-in">
        <header><h2>{title}</h2><button type="button" className="btn dark small" onClick={onClose}>{close}</button></header>
        {children}
      </div>
    </dialog>
  );
}

export function Tablero() {
  const toast = useToast();
  const list = useBoards();
  const [params, setParams] = useSearchParams();
  const [takes, setTakes] = useState<Take[] | null>(null);
  const [open, setOpen] = useState<Open>(null);
  const [byKind, setByKind] = useState(false);
  const [pick, setPick] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [coming, setComing] = useState(false);
  const today = localDay();

  useEffect(() => {
    // Primero lo que llegó armado, para que un tablero no se arme dos veces.
    const ready = takeDrops(() => setComing(true)).then((yes) => yes && toast('Tus mood boards ya están en el tablero.'))
      .catch(() => toast('No pude traer todos tus mood boards. Abre esta pantalla otra vez con internet.', 'error')).finally(() => setComing(false));
    loadTakes().then(async (l) => {
      await ready;
      setTakes(l);
      // Sin internet no se mueve nada; se intenta la próxima vez.
      followCalendar(l).then((yes) => yes && toast('Cambiaste días de grabar: tus tableros ya están en su fecha nueva.')).catch(() => undefined);
    }).catch(() => setTakes([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El que ella abrió; si no, el del próximo día de grabar.
  const ahead = list.filter((b) => b.day && b.day >= today).sort((a, b) => (a.day ?? '').localeCompare(b.day ?? ''))[0];
  const board = list.find((b) => b.id === params.get('t')) ?? ahead ?? list[0];
  const go = (id: string) => { setPick(null); setOpen(null); setParams({ t: id }, { replace: true }); };
  const change = (fn: (b: Board) => Board) => board && changeBoard(board.id, fn);
  const days = daysOf(takes ?? []);
  const next = days.find((d) => d.day >= today && !list.some((b) => b.day === d.day));
  // Un guion que entró al día después de armar el tablero.
  const late = board?.day ? (days.find((d) => d.day === board.day)?.takes ?? []).filter((t) => !board.rows.some((r) => r.piece === t.id)) : [];

  function start(b: Board) {
    addBoard(b);
    go(b.id);
  }
  /** Una foto en una toma con hueco; varias a la vez, o si ya tiene foto, entran como tomas nuevas en la fila. */
  async function photos(files: Blob[], rowId: string, cellId?: string) {
    if (!files.length || !board) return;
    const at = board.id;
    setBusy(true);
    let bad = 0;
    let slot = cellId;
    for (const f of files) {
      try {
        const img = await keepPhoto(f);
        const to = slot;
        slot = undefined;
        changeBoard(at, (b) => (to ? patchCell(b, to, { img }) : { ...b, rows: b.rows.map((r) => (r.id === rowId ? { ...r, cells: [...r.cells, { id: uid(), text: '', img }] } : r)) }));
      } catch {
        bad++;
      }
    }
    setBusy(false);
    if (bad) toast(`No pude abrir ${many(bad, 'foto', 'fotos')}. Guárdala como JPG y prueba otra vez.`, 'error');
  }

  const cells = board?.rows.flatMap((r) => r.cells) ?? [];
  const done = cells.filter((c) => c.done).length;
  const withPic = cells.filter((c) => c.img).length;
  // Solo fotos, sin tomas escritas: es para mirar, no hay nada que marcar.
  const album = cells.length > 0 && !board?.day && cells.every((c) => !c.text);
  const groups: { id: string; title: string; row?: Row; cells: { c: Cell; n: number; row: Row }[] }[] = !board
    ? []
    : byKind
      ? KINDS.map(([k, title]) => ({ id: k, title, cells: board.rows.flatMap((row) => row.cells.map((c, i) => ({ c, n: i + 1, row })).filter((x) => kindOf(x.c.text) === k)) })).filter((g) => g.cells.length)
      : board.rows.map((row) => ({ id: row.id, title: row.title, row, cells: row.cells.map((c, i) => ({ c, n: i + 1, row })) }));

  const openRow = open && 'row' in open ? board?.rows.find((r) => r.id === open.row) : undefined;
  const cellRow = open && 'cell' in open ? board?.rows.find((r) => r.cells.some((c) => c.id === open.cell)) : undefined;
  const cell = open && 'cell' in open ? cellRow?.cells.find((c) => c.id === open.cell) : undefined;

  const planCard = next && (
    <section className="card tb-plan">
      <h2>{next.day === today ? 'Hoy grabas' : dayName(next.day)}</h2>
      <p>{many(next.takes.length, 'video', 'videos')} con {many(next.shots, 'toma', 'tomas')} en sus guiones.</p>
      <button type="button" className="btn pink" onClick={() => start(newBoard(dayName(next.day), next.takes.map(rowOf), next.day))}>Armar este tablero</button>
    </section>
  );

  return (
    <div className={pick ? 'tb-picking' : undefined}>
      <h1 className="h1">Tablero de tomas</h1>
      <p className="lead">Una foto de referencia por toma. Míralo antes de grabar y ve marcando.</p>
      {list.length > 0 && (
        <nav className="tb-boards" aria-label="Mis tableros">
          {[...list].sort((a, b) => (a.day ?? '9').localeCompare(b.day ?? '9')).map((b) => <button key={b.id} type="button" className={`chip-btn${b.id === board?.id ? ' on' : ''}`} aria-pressed={b.id === board?.id} onClick={() => go(b.id)}>{b.name}</button>)}
          <button type="button" className="chip-btn" onClick={() => start(newBoard('Tablero nuevo', [{ id: uid(), title: 'Fotos que me gustan', cells: [] }]))}>+ Nuevo</button>
        </nav>
      )}
      {coming && <p className="tb-late" role="status"><span>Trayendo tus mood boards. Deja esta pantalla abierta un momento.</span></p>}
      {!takes && !board && <div className="skeleton" />}
      {planCard}
      {takes && !board && (
        <div className="empty">
          {!next && <p>Cuando un guion tenga día de grabar, su tablero se arma aquí con un toque.</p>}
          <button type="button" className="btn ghost small" onClick={() => start(newBoard('Tablero nuevo', [{ id: uid(), title: 'Fotos que me gustan', cells: [] }]))}>Empezar uno vacío</button>
        </div>
      )}

      {board && (
        <section aria-label={board.name}>
          <div className="tb-head">
            <input key={board.id} className="tb-name" aria-label="Nombre del tablero" defaultValue={board.name} maxLength={60} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== board.name) change((b) => ({ ...b, name: v })); else e.target.value = board.name; }} />
            <p className="tb-count" role="status">{album ? many(withPic, 'foto', 'fotos') : <>{many(done, 'grabada', 'grabadas')} de {cells.length} · {withPic} con foto</>}{busy && ' · Guardando foto…'}{!isSaved() && ' · Falta subir. Se sube sola cuando vuelva el internet.'}</p>
            {cells.length > 0 && !album && <div className="tb-bar" aria-hidden="true"><i style={{ width: `${(done / cells.length) * 100}%` }} /></div>}
            <div className="tb-tools">
              <div className="tb-seg" role="group" aria-label="Cómo ordenar">
                <button type="button" aria-pressed={!byKind} onClick={() => setByKind(false)}>Por video</button>
                <button type="button" aria-pressed={byKind} onClick={() => setByKind(true)}>Por tipo de toma</button>
              </div>
              {withPic > 0 && <button type="button" className="btn ghost small" aria-pressed={Boolean(pick)} onClick={() => setPick(pick ? null : [])}>{pick ? 'Cancelar' : 'Hacer otro video'}</button>}
            </div>
            {pick && <p className="tb-tip">Toca las fotos que quieres usar en el video nuevo.</p>}
          </div>

          {late.map((t) => (
            <p key={t.id} className="tb-late"><span>«{t.title}» también se graba ese día.</span><button type="button" className="btn dark small" onClick={() => change((b) => ({ ...b, rows: [...b.rows, rowOf(t)] }))}>Agregar</button></p>
          ))}

          {groups.map((g) => (
            <section key={g.id} className="tb-row" onDragOver={(e) => g.row && e.preventDefault()} onDrop={(e) => { if (!g.row) return; e.preventDefault(); void photos([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')), g.row.id); }}>
              <header>
                <h2>{g.title}</h2>
                {g.row && !pick && <button type="button" className="tb-more" aria-label={`Cambiar la fila ${g.title}`} onClick={() => setOpen({ row: g.id })}>···</button>}
              </header>
              <div className="tb-grid">
                {g.cells.map(({ c, n, row }) => {
                  const on = pick?.includes(c.id);
                  const label = c.text || `Foto ${n}`;
                  return (
                    <div key={c.id} className={`tb-cell${c.done ? ' done' : ''}${on ? ' on' : ''}`}>
                      <button type="button" className="tb-open" disabled={Boolean(pick) && !c.img} aria-pressed={pick ? on : undefined} aria-label={pick ? `Elegir ${label}` : `Abrir ${label}`} onClick={() => (pick ? setPick(on ? pick.filter((x) => x !== c.id) : [...pick, c.id]) : setOpen({ cell: c.id }))}>
                        <span className={`tb-pic${c.img ? '' : ' none'}`}>{c.img ? <Pic id={c.img} alt="" /> : <em>+ Foto</em>}</span>
                        {c.text && <span className="tb-text"><b>{n}</b> {c.text}</span>}
                        {byKind && <small>{row.title}</small>}
                      </button>
                      {!pick && !album && <button type="button" className="tb-ok" aria-pressed={Boolean(c.done)} aria-label={`Ya grabé: ${label}`} onClick={() => change((b) => patchCell(b, c.id, { done: !c.done }))}>✓</button>}
                    </div>
                  );
                })}
                {g.row && !pick && (
                  <label className="tb-add">+ Fotos<input type="file" accept="image/*" multiple aria-label={`Agregar fotos a ${g.title}`} onChange={(e) => { void photos([...(e.target.files ?? [])], g.id); e.target.value = ''; }} /></label>
                )}
              </div>
            </section>
          ))}

          {!pick && (
            <div className="actions tb-end">
              <button type="button" className="btn dark" onClick={() => { const id = uid(); change((b) => ({ ...b, rows: [...b.rows, { id, title: 'Fila nueva', cells: [] }] })); setByKind(false); setOpen({ row: id }); }}>Agregar una fila</button>
              {board.rows.some((r) => r.piece) && <Link className="btn pink" to={`/centro/sesion?ids=${board.rows.flatMap((r) => (r.piece ? [r.piece] : [])).join(',')}`}>Empezar a grabar</Link>}
              <button type="button" className="btn ghost" onClick={() => { if (window.confirm(`¿Borrar «${board.name}» con sus fotos? Tus guiones no se tocan.`)) { dropBoard(board.id); setParams({}, { replace: true }); } }}>Borrar tablero</button>
            </div>
          )}
        </section>
      )}

      {pick && pick.length > 0 && (
        <div className="tb-go"><button type="button" className="btn pink" onClick={() => setOpen({ make: true })}>Seguir con {many(pick.length, 'foto', 'fotos')}</button></div>
      )}

      {openRow && board && (
        <Sheet title="Esta fila" onClose={() => setOpen(null)}>
          <label>Nombre<input defaultValue={openRow.title} maxLength={120} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== openRow.title) change((b) => ({ ...b, rows: b.rows.map((r) => (r.id === openRow.id ? { ...r, title: v } : r)) })); }} /></label>
          <NewShot onAdd={(t) => change((b) => ({ ...b, rows: b.rows.map((r) => (r.id === openRow.id ? { ...r, cells: [...r.cells, toCell(t)] } : r)) }))} />
          <div className="actions">
            <button type="button" className="btn ghost small" disabled={board.rows[0].id === openRow.id} onClick={() => change((b) => ({ ...b, rows: shift(b.rows, openRow.id, -1) }))}>Subir</button>
            <button type="button" className="btn ghost small" disabled={board.rows[board.rows.length - 1].id === openRow.id} onClick={() => change((b) => ({ ...b, rows: shift(b.rows, openRow.id, 1) }))}>Bajar</button>
            <button type="button" className="btn ghost small" onClick={() => { if (!openRow.cells.length || window.confirm('¿Quitar esta fila con sus fotos?')) { setOpen(null); change((b) => ({ ...b, rows: b.rows.filter((r) => r.id !== openRow.id) })); } }}>Quitar fila</button>
          </div>
        </Sheet>
      )}
      {cell && cellRow && board && (
        <CellSheet key={cell.id} cell={cell} row={cellRow} board={board} busy={busy} change={change} onFiles={(f) => photos(f, cellRow.id, cell.id)} onClose={() => setOpen(null)} />
      )}
      {open && 'make' in open && board && pick && (
        <MakeSheet cells={cells.filter((c) => pick.includes(c.id))} onClose={() => setOpen(null)} onMade={(b) => { start(b); toast('Tu video nuevo ya está en Guiones, con su tablero.'); }} />
      )}
    </div>
  );
}

function NewShot({ onAdd }: { onAdd: (t: string) => void }) {
  const [t, setT] = useState('');
  const add = () => { if (t.trim()) { onAdd(t.trim()); setT(''); } };
  return (
    <>
      <label>Una toma más<input value={t} maxLength={200} placeholder="La textura entre dos dedos" onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /></label>
      <button type="button" className="btn dark small" disabled={!t.trim()} onClick={add}>Agregar toma</button>
    </>
  );
}

function CellSheet({ cell, row, board, busy, change, onFiles, onClose }: { cell: Cell; row: Row; board: Board; busy: boolean; change: (fn: (b: Board) => Board) => void; onFiles: (f: Blob[]) => Promise<void>; onClose: () => void }) {
  const [q, setQ] = useState(() => searchWords(cell.text, row.title));
  const [msg, setMsg] = useState('');
  const files = useRef(onFiles);
  files.current = onFiles;
  useEffect(() => {
    // En el iPad con teclado o la computadora: copiar la foto y pegarla aquí.
    const paste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].filter((x) => x.type.startsWith('image/'));
      if (f.length) { e.preventDefault(); setMsg(''); void files.current(f.slice(0, 1)); }
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, []);
  async function paste() {
    setMsg('');
    try {
      for (const it of await navigator.clipboard.read()) {
        const type = it.types.find((t) => t.startsWith('image/'));
        if (type) return void (await onFiles([await it.getType(type)]));
      }
      setMsg('No hay una foto copiada. Mantén el dedo sobre la foto, toca Copiar y vuelve.');
    } catch {
      setMsg('No pude pegarla. Guárdala en tus fotos y usa «Elegir foto».');
    }
  }
  const save = (p: Partial<Cell>) => change((b) => patchCell(b, cell.id, p));
  const i = row.cells.findIndex((c) => c.id === cell.id);
  const slide = (by: number) => change((b) => ({ ...b, rows: b.rows.map((r) => (r.id === row.id ? { ...r, cells: shift(r.cells, cell.id, by) } : r)) }));
  const link = /^https?:\/\//i.test(cell.url ?? '') ? cell.url : undefined;
  return (
    <Sheet title={`Toma ${i + 1}${cell.time ? ` · ${cell.time}` : ''}`} onClose={onClose}>
      {cell.img && <div className="tb-big"><Pic id={cell.img} alt={cell.text || 'Foto de referencia'} /></div>}
      <div className="tb-photo">
        <label className="btn pink">{busy ? 'Guardando…' : cell.img ? 'Cambiar foto' : 'Elegir foto'}<input type="file" accept="image/*" disabled={busy} onChange={(e) => { setMsg(''); void onFiles([...(e.target.files ?? [])]); e.target.value = ''; }} /></label>
        <button type="button" className="btn dark" disabled={busy} onClick={() => void paste()}>Pegar foto copiada</button>
      </div>
      {msg && <p className="error" role="alert">{msg}</p>}
      <label>Buscar inspiración<input value={q} maxLength={120} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="tb-find">{SEARCH.map(([name, to]) => <a key={name} className="btn ghost small" href={to(q.trim() || 'ugc aesthetic')} target="_blank" rel="noopener noreferrer">{name}</a>)}</div>
      <label>Qué voy a grabar<textarea rows={3} defaultValue={cell.text} maxLength={400} onBlur={(e) => e.target.value.trim() !== cell.text && save({ text: e.target.value.trim() })} /></label>
      <label>Enlace de la foto (opcional)<input type="url" inputMode="url" defaultValue={cell.url ?? ''} maxLength={600} placeholder="https://" onBlur={(e) => e.target.value.trim() !== (cell.url ?? '') && save({ url: e.target.value.trim() })} /></label>
      {link && <p><a href={link} target="_blank" rel="noopener noreferrer"><u>Ver de dónde salió</u></a></p>}
      {board.rows.length > 1 && <label>Fila<select value={row.id} onChange={(e) => change((b) => moveCell(b, cell.id, e.target.value))}>{board.rows.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>}
      <div className="actions">
        <button type="button" className="btn ghost small" disabled={i === 0} onClick={() => slide(-1)}>Antes</button>
        <button type="button" className="btn ghost small" disabled={i === row.cells.length - 1} onClick={() => slide(1)}>Después</button>
        {cell.img && <button type="button" className="btn ghost small" onClick={() => save({ img: undefined })}>Quitar foto</button>}
        <button type="button" className="btn ghost small" onClick={() => { onClose(); change((b) => dropCell(b, cell.id)); }}>Quitar toma</button>
      </div>
    </Sheet>
  );
}

/** Las fotos elegidas pasan a un video nuevo con una de sus fórmulas: guion, pieza y tablero. */
function MakeSheet({ cells, onClose, onMade }: { cells: Cell[]; onClose: () => void; onMade: (b: Board) => void }) {
  const [subject, setSubject] = useState('');
  const [f, setF] = useState<Formula>(FORMULAS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function make() {
    setBusy(true);
    setError('');
    try {
      const d = fromFormula(f, subject, 0);
      const id = await saveFormula(f, d);
      const { data } = await supabase.from('scripts').select('title').eq('id', id).single();
      const title = (data as { title: string } | null)?.title ?? d.title;
      const { data: p } = await supabase.from('studio_pieces').select('id').eq('title', title).limit(1);
      const shots = shotsOf(d.body).map(toCell);
      const rows = shots.map((s, i) => ({ ...s, ...(cells[i] ? { img: cells[i].img, url: cells[i].url } : {}) }));
      const extra = cells.slice(shots.length).map((c) => ({ id: uid(), text: c.text, img: c.img, url: c.url }));
      onMade(newBoard(title.slice(0, 60), [{ id: uid(), title, piece: (p?.[0] as { id: string } | undefined)?.id, cells: [...rows, ...extra] }]));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Sheet title="Otro video con estas fotos" close="Volver" onClose={onClose}>
      <div className="tb-mini">{cells.map((c) => c.img && <span key={c.id} className="tb-pic"><Pic id={c.img} alt="" /></span>)}</div>
      <label>{f.ask}<input value={subject} maxLength={80} placeholder="Escribe de qué va" onChange={(e) => setSubject(e.target.value)} /></label>
      <fieldset className="tb-forms">
        <legend>Cómo lo cuentas</legend>
        {FORMULAS.map((x) => (
          <label key={x.id}><input type="radio" name="formula" checked={x.id === f.id} onChange={() => setF(x)} /><span><b>{x.name}</b><small>{x.face ? 'Sales tú' : 'Sin tu cara'} · {many(x.shots.length, 'toma', 'tomas')}</small></span></label>
        ))}
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="btn pink tb-make" disabled={busy || !subject.trim()} onClick={() => void make()}>{busy ? 'Creando…' : 'Crear guion y tablero'}</button>
    </Sheet>
  );
}
