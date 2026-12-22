import { useEffect, useRef, useState } from 'react';
import { renderFiles, shareFiles, type Doc, type ImgCache } from '../../lib/design';

type Props = { doc: Doc; base: string; cache: ImgCache; learn: boolean; onLearn: (on: boolean) => void; onClose: () => void; onSaved: () => void };
/** Muestra las imágenes ya terminadas: lo que ves aquí es exactamente el archivo que se guarda. */
export function ExportSheet({ doc, base, cache, learn, onLearn, onClose, onSaved }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [big, setBig] = useState(false);
  const [jpg, setJpg] = useState(false);
  const [msg, setMsg] = useState('');
  const [off, setOff] = useState<Set<number>>(new Set());
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    let mine = true;
    const made: string[] = [];
    setFiles([]);
    setUrls([]);
    setErr('');
    renderFiles(doc, base, cache, undefined, jpg ? 'image/jpeg' : 'image/png', big ? 2 : 1).then((fs) => {
      if (!mine) return;
      made.push(...fs.map((f) => URL.createObjectURL(f)));
      setFiles(fs);
      setUrls(made);
    }).catch((e: Error) => mine && setErr(e.message || 'No se pudo crear la imagen.'));
    return () => {
      mine = false;
      live.current = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [doc, base, cache, big, jpg]);
  const pick = files.filter((_, i) => !off.has(i));
  const slots = doc.slides.filter((s) => s.layers.some((l) => l.type === 'img' && !l.fileId)).length;
  async function save() {
    const r = await shareFiles(pick);
    if (r === 'cancelled') return;
    setMsg(r === 'shared' ? 'Listo. Si elegiste «Guardar imagen», ya están en tus Fotos.' : 'Descargando. Si tu navegador pregunta, permite varias descargas.');
    onSaved();
  }
  return (
    <div className="ex-back" role="dialog" aria-modal="true" aria-label="Guardar imágenes" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ex">
        <div className="ex-top">
          <h2>Guardar</h2>
          <button type="button" className="chip-btn" onClick={onClose}>Cerrar</button>
        </div>
        {!files.length && !err && <p className="muted">Creando tus imágenes…</p>}
        {err && <p role="alert">{err}</p>}
        {slots > 0 && <p className="low-note">Hay {slots === 1 ? 'una diapositiva con un hueco' : `${slots} diapositivas con huecos`} sin foto. En la descarga ese hueco sale vacío.</p>}
        <div className="ex-list">
          {urls.map((u, i) => (
            <button key={u} type="button" className={off.has(i) ? 'off' : ''} aria-pressed={!off.has(i)} disabled={urls.length === 1} onClick={() => setOff((o) => { const nx = new Set(o); if (!nx.delete(i)) nx.add(i); return nx; })}>
              <img src={u} alt={`Imagen ${i + 1} terminada`} />
              {urls.length > 1 && <span>{off.has(i) ? '' : '✓ '}{i + 1}</span>}
            </button>
          ))}
        </div>
        <div className="actions">
          <button type="button" className={big ? 'chip-btn on' : 'chip-btn'} onClick={() => setBig(!big)}>Doble tamaño</button>
          <button type="button" className={jpg ? 'chip-btn on' : 'chip-btn'} onClick={() => setJpg(!jpg)}>JPG liviano</button>
        </div>
        <label className="ex-learn"><input type="checkbox" checked={learn} onChange={(e) => onLearn(e.target.checked)} /> Aprender mi manera de editar con este diseño</label>
        <button type="button" className="btn pink" disabled={!pick.length} onClick={() => void save()}>{pick.length > 1 ? `Guardar las ${pick.length}` : 'Guardar imagen'}</button>
        {msg && <p className="muted" role="status">{msg}</p>}
      </div>
    </div>
  );
}
