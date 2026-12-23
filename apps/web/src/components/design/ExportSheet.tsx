import { useEffect, useRef, useState } from 'react';
import { moves, renderFiles, secsOf, shareFiles, type Doc, type ImgCache } from '../../lib/design';
import { slideVideo } from '../../lib/slidevideo';

type Props = { doc: Doc; base: string; cache: ImgCache; learn: boolean; onLearn: (on: boolean) => void; onClose: () => void; onSaved: () => void };
/** Muestra las imágenes ya terminadas: lo que ves aquí es exactamente el archivo que se guarda. */
export function ExportSheet({ doc, base, cache, learn, onLearn, onClose, onSaved }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [big, setBig] = useState(false);
  const [jpg, setJpg] = useState(false);
  const canMove = moves(doc);
  const [video, setVideo] = useState(canMove);
  const [pops, setPops] = useState(false);
  const [done, setDone] = useState('');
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
    setDone('');
    const n = doc.slides.length;
    const films = async () => {
      const out: File[] = [];
      for (let i = 0; i < n; i++) {
        const b = await slideVideo(doc.from?.part === 'clips' ? { ...doc, slides: [doc.slides[i]] } : doc, doc.from?.part === 'clips' ? 0 : i, cache, { pops, isCancelled: () => !mine, onProgress: (x) => mine && setDone(`${n > 1 ? `Video ${i + 1} de ${n}: ` : ''}${Math.round(x * 100)} %`) });
        if (!b) return [];
        out.push(new File([b], `${base}${n > 1 ? `-${String(i + 1).padStart(2, '0')}` : ''}.mp4`, { type: 'video/mp4' }));
      }
      return out;
    };
    (video ? films() : renderFiles(doc, base, cache, undefined, jpg ? 'image/jpeg' : 'image/png', big ? 2 : 1)).then((fs) => {
      if (!mine) return;
      made.push(...fs.map((f) => URL.createObjectURL(f)));
      setFiles(fs);
      setUrls(made);
    }).catch((e: Error) => mine && setErr(e.message || (video ? 'No se pudo crear el video.' : 'No se pudo crear la imagen.')));
    return () => {
      mine = false;
      live.current = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [doc, base, cache, big, jpg, video, pops]);
  const pick = files.filter((_, i) => !off.has(i));
  const slots = doc.slides.filter((s) => s.layers.some((l) => l.type === 'img' && !l.fileId)).length;
  async function save() {
    const r = await shareFiles(pick);
    if (r === 'cancelled') return;
    setMsg(r === 'shared' ? 'Listo. Si elegiste «Guardar», ya están en tus Fotos.' : 'Descargando. Si tu navegador pregunta, permite varias descargas.');
    onSaved();
  }
  return (
    <div className="ex-back" role="dialog" aria-modal="true" aria-label="Guardar" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ex">
        <div className="ex-top">
          <h2>Guardar</h2>
          <button type="button" className="chip-btn" onClick={onClose}>Cerrar</button>
        </div>
        {canMove && (
          <div className="ds-seg" role="tablist" aria-label="Qué guardar">
            <button type="button" role="tab" aria-selected={video} onClick={() => setVideo(true)}>Video con movimiento</button>
            <button type="button" role="tab" aria-selected={!video} onClick={() => setVideo(false)}>Imagen quieta</button>
          </div>
        )}
        {!files.length && !err && <p className="muted" role="status">{video ? `Creando ${doc.slides.length > 1 ? 'tus videos' : 'tu video'}… ${done}` : 'Creando tus imágenes…'}</p>}
        {err && <p role="alert">{err}</p>}
        {slots > 0 && <p className="low-note">Hay {slots === 1 ? 'una diapositiva con un hueco' : `${slots} diapositivas con huecos`} sin foto. En la descarga ese hueco sale vacío.</p>}
        <div className="ex-list">
          {urls.map((u, i) => (
            <button key={u} type="button" className={off.has(i) ? 'off' : ''} aria-pressed={!off.has(i)} disabled={urls.length === 1} onClick={() => setOff((o) => { const nx = new Set(o); if (!nx.delete(i)) nx.add(i); return nx; })}>
              {files[i]?.type === 'video/mp4' ? <video src={u} muted autoPlay loop playsInline aria-label={`Video ${i + 1} terminado, ${secsOf(doc.slides[i])} segundos`} /> : <img src={u} alt={`Imagen ${i + 1} terminada`} />}
              {urls.length > 1 && <span>{off.has(i) ? '' : '✓ '}{i + 1}</span>}
            </button>
          ))}
        </div>
        <div className="actions">
          {video ? (
            <button type="button" className={pops ? 'chip-btn on' : 'chip-btn'} aria-pressed={pops} onClick={() => setPops(!pops)}>Con sonido «pop»</button>
          ) : (
            <>
              <button type="button" className={big ? 'chip-btn on' : 'chip-btn'} onClick={() => setBig(!big)}>Doble tamaño</button>
              <button type="button" className={jpg ? 'chip-btn on' : 'chip-btn'} onClick={() => setJpg(!jpg)}>JPG liviano</button>
            </>
          )}
        </div>
        <label className="ex-learn"><input type="checkbox" checked={learn} onChange={(e) => onLearn(e.target.checked)} /> Aprender mi manera de editar con este diseño</label>
        <button type="button" className="btn pink" disabled={!pick.length} onClick={() => void save()}>{pick.length > 1 ? `Guardar las ${pick.length}` : video ? 'Guardar video' : 'Guardar imagen'}</button>
        {msg && <p className="muted" role="status">{msg}</p>}
      </div>
    </div>
  );
}
