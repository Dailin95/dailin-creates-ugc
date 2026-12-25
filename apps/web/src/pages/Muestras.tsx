import { useState, type ChangeEvent } from 'react';
import { AI_BRAND_TAG, AI_TAG, isAi, AREA_NAME, VIDEO_CATS, areaOf, collectionOf, mediaUrl, shotOf, titleOf } from '../lib/portfolio';

export type Item = {
  id: string;
  title: string;
  title_en: string | null;
  description: string | null;
  brand_name: string | null;
  category: string | null;
  media_path: string | null;
  media_kind: 'video' | 'image' | null;
  sort_order: number;
  is_published: boolean;
};
export type Into = { collection: string; category: string | null; ai: boolean };
type Group = { key: string; name: string; kind: 'video' | 'col' | 'single'; items: Item[] };

export function groupItems(items: Item[]): Group[] {
  const cols = new Map<string, Item[]>();
  const vids: Item[] = [];
  const singles: Item[] = [];
  for (const i of items) {
    const c = collectionOf(i);
    if (i.media_kind === 'video') vids.push(i);
    else if (c) cols.set(c, [...(cols.get(c) ?? []), i]);
    else singles.push(i);
  }
  const out: Group[] = [];
  if (vids.length) out.push({ key: 'v', name: 'Videos', kind: 'video', items: vids });
  for (const [name, xs] of cols) out.push({ key: `c:${name}`, name, kind: 'col', items: xs });
  if (singles.length) out.push({ key: 's', name: 'Fotos sueltas', kind: 'single', items: singles });
  return out;
}

const Thumb = ({ it }: { it: Item }) =>
  !it.media_path ? null : it.media_kind === 'video' ? (
    <video src={`${mediaUrl(it.media_path)}#t=0.1`} muted playsInline preload="metadata" />
  ) : (
    <img src={mediaUrl(it.media_path)} alt="" loading="lazy" />
  );

function Editor({ it, names, pos, total, onChange, onMove, onDelete, onClose }: { it: Item; names: string[]; pos: number; total: number; onChange: (id: string, p: Partial<Item>) => void; onMove: (d: -1 | 1) => void; onDelete: () => void; onClose: () => void }) {
  const video = it.media_kind === 'video';
  const [shot, setShot] = useState(video ? it.title : shotOf(it));
  const [en, setEn] = useState(it.title_en ?? '');
  const [b, setB] = useState(it.brand_name ?? '');
  const [c, setC] = useState(it.category ?? '');
  const [d, setD] = useState(isAi(it.description) ? '' : (it.description ?? ''));
  const ai = isAi(it.description);
  const flush = () => {
    const p: Partial<Item> = {};
    const title = video ? shot.trim() : titleOf(collectionOf(it), shot);
    if (title && title !== it.title) p.title = title;
    if (en.trim() !== (it.title_en ?? '')) p.title_en = en.trim() || null;
    if (b.trim() !== (it.brand_name ?? '')) p.brand_name = b.trim() || null;
    if (c.trim() !== (it.category ?? '')) p.category = c.trim() || null;
    if (!ai && d.trim() !== (it.description ?? '')) p.description = d.trim() || null;
    if (Object.keys(p).length) onChange(it.id, p);
  };
  return (
    <div className="ms-edit form">
      <div className="ms-big"><Thumb it={it} /></div>
      <label>Título<input value={shot} onChange={(e) => setShot(e.target.value)} onBlur={flush} /></label>
      <label>Título en inglés<input value={en} onChange={(e) => setEn(e.target.value)} onBlur={flush} placeholder={shot} /></label>
      {!video && (
        <label>
          Colección
          <select value={collectionOf(it)} onChange={(e) => onChange(it.id, { title: titleOf(e.target.value, shot) })}>
            <option value="">Suelta, sin colección</option>
            {names.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      )}
      {video ? (
        <label>
          Categoría
          <select value={c} onChange={(e) => { setC(e.target.value); onChange(it.id, { category: e.target.value || null }); }}>
            <option value="">Sin categoría</option>
            {Array.from(new Set([...VIDEO_CATS, ...(c ? [c] : [])])).map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      ) : (
        <label>Categoría<input value={c} onChange={(e) => setC(e.target.value)} onBlur={flush} placeholder="Ej. Skincare y belleza" /></label>
      )}
      <p className="muted">Sale en «{AREA_NAME[areaOf(it)]}».{areaOf(it) === 'ugc' ? ' Con «Tech y apps» va a Tech UGC.' : ''}</p>
      <label>Marca (solo si fue colaboración real)<input value={b} onChange={(e) => setB(e.target.value)} onBlur={flush} /></label>
      {!ai && <label>Descripción corta<textarea rows={2} value={d} onChange={(e) => setD(e.target.value)} onBlur={flush} /></label>}
      <label className="ms-check"><input type="checkbox" checked={ai} onChange={(e) => onChange(it.id, { description: e.target.checked ? AI_TAG : d.trim() || null })} /> Hecha con IA</label>
      {ai && <label className="ms-check"><input type="checkbox" checked={it.description === AI_BRAND_TAG} onChange={(e) => onChange(it.id, { description: e.target.checked ? AI_BRAND_TAG : AI_TAG })} /> Sale una marca real (sin afiliación)</label>}
      <label className="ms-check"><input type="checkbox" checked={it.is_published} onChange={(e) => onChange(it.id, { is_published: e.target.checked })} /> Se ve en el portafolio</label>
      <div className="pa-actions">
        <button type="button" className="btn ghost small" disabled={pos === 0} onClick={() => onMove(-1)}>← Antes</button>
        <button type="button" className="btn ghost small" disabled={pos === total - 1} onClick={() => onMove(1)}>Después →</button>
        <button type="button" className="btn ghost small" onClick={onDelete}>Borrar</button>
        <button type="button" className="btn dark small" onClick={onClose}>Listo</button>
      </div>
    </div>
  );
}

type Props = {
  items: Item[];
  uploading: string | null;
  onUpload: (files: File[], into: Into | null) => void;
  onChange: (id: string, p: Partial<Item>) => void;
  onMany: (changes: { id: string; p: Partial<Item> }[]) => void;
  onOrder: (next: Item[]) => void;
  onDelete: (it: Item) => void;
};

/** Muestras del portafolio agrupadas por colección, igual que las ve el público. */
export function Muestras({ items, uploading, onUpload, onChange, onMany, onOrder, onDelete }: Props) {
  const groups = groupItems(items);
  const names = groups.filter((g) => g.kind === 'col').map((g) => g.name);
  const [open, setOpenRaw] = useState<string | null>(() => {
    const want = new URLSearchParams(window.location.search).get('abrir');
    if (want) return want;
    try {
      return sessionStorage.getItem('dc-ms-open');
    } catch {
      return null;
    }
  });
  const setOpen = (k: string | null) => {
    setOpenRaw(k);
    try {
      if (k) sessionStorage.setItem('dc-ms-open', k);
      else sessionStorage.removeItem('dc-ms-open');
    } catch {
      /* sin almacenamiento */
    }
  };
  const [sel, setSel] = useState<string | null>(null);
  const [fresh, setFresh] = useState('');

  const pick = (into: Into | null) => (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length) onUpload(files, into);
  };
  const flat = (gs: Group[]) => gs.flatMap((g) => g.items);
  const moveGroup = (i: number, d: -1 | 1) => {
    const gs = [...groups];
    [gs[i], gs[i + d]] = [gs[i + d], gs[i]];
    onOrder(flat(gs));
  };
  const moveItem = (g: Group, i: number, d: -1 | 1) => {
    const xs = [...g.items];
    [xs[i], xs[i + d]] = [xs[i + d], xs[i]];
    onOrder(flat(groups.map((x) => (x.key === g.key ? { ...x, items: xs } : x))));
  };
  const rename = (g: Group) => {
    const n = window.prompt('Nombre de la colección', g.name)?.replace(/\s+—\s+/g, ' - ').trim();
    if (!n || n === g.name) return;
    onMany(g.items.map((i) => ({ id: i.id, p: { title: titleOf(n, shotOf(i)) } })));
    setOpen(`c:${n}`);
  };

  return (
    <div className="ms">
      <div className="card ms-new">
        <b>Nueva colección</b>
        <input value={fresh} onChange={(e) => setFresh(e.target.value)} placeholder="Nombre de la colección" aria-label="Nombre de la nueva colección" />
        <div className="pa-bar">
          <label className={`btn pink small${uploading ? ' busy' : !fresh.trim() ? ' wait' : ''}`}>
            {uploading ? 'Subiendo…' : 'Elegir fotos'}
            <input type="file" accept="image/*" multiple hidden disabled={!!uploading || !fresh.trim()} onChange={(e) => { pick({ collection: fresh.replace(/\s+—\s+/g, ' - ').trim(), category: null, ai: false })(e); setFresh(''); }} />
          </label>
          <label className={`btn ghost small${uploading ? ' busy' : ''}`}>
            Subir video
            <input type="file" accept="video/*" multiple hidden disabled={!!uploading} onChange={pick(null)} />
          </label>
        </div>
      </div>
      {groups.map((g, gi) => {
        const on = g.items.filter((i) => i.is_published).length;
        const isOpen = open === g.key;
        const allAi = g.items.every((i) => isAi(i.description));
        const cur = g.items.findIndex((i) => i.id === sel);
        return (
          <section key={g.key} className="card ms-col">
            <button type="button" className="ms-head" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : g.key); setSel(null); }}>
              <span className="ms-stack">{g.items.slice(0, 3).map((i) => <span key={i.id}><Thumb it={i} /></span>)}</span>
              <span className="ms-name">
                <b>{g.name}</b>
                <small>{g.items.length} {g.kind === 'video' ? (g.items.length === 1 ? 'video' : 'videos') : g.items.length === 1 ? 'foto' : 'fotos'} · {on === g.items.length ? 'publicada' : on === 0 ? 'oculta' : `${on} publicadas`}</small>
              </span>
              <span className={`ms-arrow${isOpen ? ' up' : ''}`} aria-hidden="true">⌄</span>
            </button>
            {isOpen && (
              <>
                <div className="pa-actions">
                  {g.kind === 'col' && (
                    <>
                      <label className={`btn pink small${uploading ? ' busy' : ''}`}>
                        {uploading ? 'Subiendo…' : '+ Fotos'}
                        <input type="file" accept="image/*" multiple hidden disabled={!!uploading} onChange={pick({ collection: g.name, category: g.items[0].category, ai: allAi })} />
                      </label>
                      <button type="button" className="btn ghost small" onClick={() => rename(g)}>Nombre</button>
                      <button type="button" className="btn ghost small" disabled={groups[gi - 1]?.kind !== 'col'} onClick={() => moveGroup(gi, -1)} aria-label="Subir colección">↑</button>
                      <button type="button" className="btn ghost small" disabled={groups[gi + 1]?.kind !== 'col'} onClick={() => moveGroup(gi, 1)} aria-label="Bajar colección">↓</button>
                    </>
                  )}
                  <button type="button" className="btn ghost small" onClick={() => onMany(g.items.map((i) => ({ id: i.id, p: { is_published: on < g.items.length } })))}>
                    {on < g.items.length ? 'Publicar todo' : 'Ocultar todo'}
                  </button>
                </div>
                <div className="ms-grid">
                  {g.items.map((i) => (
                    <button key={i.id} type="button" className={`ms-ph${i.is_published ? '' : ' off'}${sel === i.id ? ' on' : ''}`} onClick={() => setSel(sel === i.id ? null : i.id)} aria-label={`Editar ${i.title}`} aria-pressed={sel === i.id}>
                      <Thumb it={i} />
                      {!i.is_published && <small>Oculta</small>}
                    </button>
                  ))}
                </div>
                {cur >= 0 && <Editor key={g.items[cur].id} it={g.items[cur]} names={names} pos={cur} total={g.items.length} onChange={onChange} onMove={(d) => moveItem(g, cur, d)} onDelete={() => onDelete(g.items[cur])} onClose={() => setSel(null)} />}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
