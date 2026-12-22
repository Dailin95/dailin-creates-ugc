import { mediaUrl, webUrl, type Project } from '../lib/portfolio';

const EMPTY: Project = { name: '', type: '', type_en: '', url: '', cover: '', button: 'Explore Live Demo', ai: false };
type Props = { list: Project[]; uploading: boolean; onUpload: (f: File) => Promise<string | null>; onChange: (p: Project[]) => void };

/** Proyectos web del portafolio: portada, textos y el enlace al sitio original. */
export function ProjectsEditor({ list, uploading, onUpload, onChange }: Props) {
  const up = (i: number, p: Partial<Project>) => onChange(list.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (
    <section className="card form" style={{ marginTop: 22 }}>
      <h2>Proyectos web</h2>
      <p className="muted">Salen en «Web & Digital Experiences». El botón abre el sitio original en otra pestaña.</p>
      {list.map((p, i) => (
        <details key={i} open={!p.name}>
          <summary style={{ fontWeight: 700, minHeight: 44 }}>{p.name || 'Proyecto nuevo'}</summary>
          {p.cover && <img src={mediaUrl(p.cover)} alt="Portada" style={{ display: 'block', width: '100%', maxWidth: 320, borderRadius: 16, margin: '8px 0' }} />}
          <div className="pa-bar">
            <label className={`btn ghost small${uploading ? ' busy' : ''}`}>
              {p.cover ? 'Cambiar portada' : 'Subir portada'}
              <input type="file" accept="image/*" hidden disabled={uploading} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void onUpload(f).then((cover) => cover && up(i, { cover })); }} />
            </label>
            <button type="button" className="btn ghost small" onClick={() => window.confirm(`¿Quitar «${p.name || 'este proyecto'}» del portafolio?`) && onChange(list.filter((_, k) => k !== i))}>Quitar</button>
          </div>
          <label>Nombre<input value={p.name} onChange={(e) => up(i, { name: e.target.value })} /></label>
          <label>Tipo<input value={p.type} onChange={(e) => up(i, { type: e.target.value })} /></label>
          <label>Tipo en inglés<input value={p.type_en} onChange={(e) => up(i, { type_en: e.target.value })} /></label>
          <label>Enlace (https://…)<input type="url" value={p.url} onChange={(e) => up(i, { url: e.target.value })} /></label>
          {!webUrl(p.url) && <p className="muted">Sin un enlace https completo, el proyecto no se muestra.</p>}
          <label>Texto del botón<input value={p.button} onChange={(e) => up(i, { button: e.target.value })} /></label>
          <label className="ms-check"><input type="checkbox" checked={p.ai} onChange={(e) => up(i, { ai: e.target.checked })} /> Marca ficticia con imágenes de IA (muestra el aviso)</label>
        </details>
      ))}
      <button type="button" className="btn dark small" onClick={() => onChange([...list, EMPTY])}>+ Proyecto web</button>
    </section>
  );
}
