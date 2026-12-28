import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AgentFace } from '../components/AgentFace';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { ALL_TEAM, ROUTINE, TEAM, oneOf, readPaste } from './equipo';
import './venta.css';

const URL_ = `${import.meta.env.VITE_SUPABASE_URL as string}/functions/v1/claude/`;
type State = { created_at: string; used_at: string | null } | null;

/** Conectar su propia IA: enlace secreto, instrucciones del equipo y pegar a mano lo que haga. */
export function Conectar() {
  const toast = useToast();
  const [st, setSt] = useState<State | undefined>();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState('');
  const [paste, setPaste] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('claude_links').select('created_at,used_at').maybeSingle();
    setSt(error ? null : (data as State));
  }, []);
  useEffect(() => void load(), [load]);

  async function copy(text: string, ok: string) {
    try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast('No se pudo copiar. Mantén presionado el texto para copiarlo.', 'error'); }
  }
  async function make() {
    if (st && !window.confirm('El enlace anterior deja de funcionar. Tendrás que poner el nuevo en Claude. ¿Lo creo?')) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('new_claude_link');
    setBusy(false);
    if (error || typeof data !== 'string') return toast('No se pudo crear. Prueba otra vez.', 'error');
    setUrl(URL_ + data);
    void load();
  }
  async function off() {
    if (!window.confirm('Claude ya no podrá leer ni guardar nada en tu Centro. ¿Lo apago?')) return;
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from('claude_links').delete().eq('owner_id', u.user?.id ?? '');
    if (error) return toast('No se pudo apagar. Prueba otra vez.', 'error');
    setUrl('');
    setSt(null);
    toast('Conexión apagada.');
  }
  async function keep() {
    const p = readPaste(paste);
    if (!p) return toast('No encontré el bloque. Copia desde la primera { hasta la última }.', 'error');
    setBusy(true);
    const { error } = await supabase.rpc('paste_package', { p });
    setBusy(false);
    if (error) return toast(error.code === 'P0001' ? error.message : 'No se pudo guardar. Prueba otra vez.', 'error');
    setPaste('');
    toast('Listo. Quedó en Tu equipo, por aprobar.');
  }
  const day = (v: string) => new Date(v).toLocaleDateString('es', { day: 'numeric', month: 'long' });
  const one = TEAM.find((a) => a.id === who);
  return (
    <div className="cx">
      <h1 className="h1">Conectar con Claude</h1>
      <p className="lead">Tu equipo trabaja con tu propia cuenta de Claude. Lee lo que escribiste en <Link to="/centro/mi-marca">Mi cerebro</Link> y te deja el trabajo en <Link to="/centro/equipo">Tu equipo</Link>, por aprobar.</p>

      <section className="card cx-step">
        <h2><i>1</i>Crea tu enlace</h2>
        <p>Es una llave de tu Centro. No la compartas ni la enseñes en un video.</p>
        {url ? (
          <>
            <code className="cx-url">{url}</code>
            <p className="muted">Cópialo ahora: por seguridad no se vuelve a mostrar.</p>
            <button type="button" className="btn pink" onClick={() => void copy(url, 'Enlace copiado.')}>Copiar enlace</button>
          </>
        ) : (
          <>
            {st && <p className="muted" role="status">{st.used_at ? `Conectado. Lo usaste por última vez el ${day(st.used_at)}.` : `Creado el ${day(st.created_at)}. Todavía no se ha usado.`}</p>}
            <button type="button" className={`btn ${st ? 'ghost' : 'pink'}`} disabled={busy || st === undefined} onClick={() => void make()}>{st ? 'Crear otro enlace' : 'Crear mi enlace'}</button>
          </>
        )}
        {st && <button type="button" className="btn ghost small" onClick={() => void off()}>Apagar la conexión</button>}
      </section>

      <section className="card cx-step">
        <h2><i>2</i>Ponlo en Claude</h2>
        <ol>
          <li>Abre <a href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">Conectores en Claude</a>, desde el navegador.</li>
          <li>Toca «+» y elige agregar un conector personalizado.</li>
          <li>Nombre: <b>Mi Centro</b>. En la dirección, pega tu enlace. Si te pide iniciar sesión, elige que no la necesita.</li>
          <li>Toca «Agregar». Cuando Claude te pida permiso para usarlo, acéptalo.</li>
        </ol>
        <p className="muted">El plan gratis de Claude deja tener un conector personalizado. Lo que gaste tu equipo sale de tu plan de Claude, no de tu Centro.</p>
        <details><summary>Uso Claude Code</summary><code className="cx-url">claude mcp add --transport http mi-centro TU_ENLACE</code></details>
      </section>

      <section className="card cx-step">
        <h2><i>3</i>Dale las instrucciones</h2>
        <p>En Claude, crea un proyecto llamado «Mi equipo» y pega esto en sus instrucciones.</p>
        <button type="button" className="btn pink" onClick={() => void copy(ALL_TEAM, 'Instrucciones copiadas.')}>Copiar instrucciones del equipo</button>
        <details>
          <summary>Prefiero un proyecto por persona</summary>
          <div className="cx-team">
            {TEAM.map((a) => <button type="button" key={a.id} aria-pressed={who === a.id} onClick={() => setWho(who === a.id ? '' : a.id)}><AgentFace id={a.id} size={52} /><b>{a.name}</b><small>{a.role}</small></button>)}
          </div>
          {one && <><pre>{oneOf(one)}</pre><button type="button" className="btn dark small" onClick={() => void copy(oneOf(one), `Instrucciones de ${one.name} copiadas.`)}>Copiar las de {one.name}</button></>}
        </details>
      </section>

      <section className="card cx-step">
        <h2><i>4</i>Pídeles algo</h2>
        <ul className="cx-try">{TEAM.map((a) => <li key={a.id}><button type="button" onClick={() => void copy(a.try, 'Copiado. Pégalo en Claude.')}><AgentFace id={a.id} size={36} /><span>{a.try}</span></button></li>)}</ul>
        <p>Para que trabajen solas, crea en Claude una tarea programada con este pedido:</p>
        <button type="button" className="btn dark small" onClick={() => void copy(ROUTINE, 'Pedido copiado.')}>Copiar el pedido de cada semana</button>
      </section>

      <section className="card cx-step">
        <h2>¿Usas otra IA, o no quieres conectar nada?</h2>
        <p>Dale las mismas instrucciones. Al final te da un bloque con llaves {'{ }'}. Pégalo aquí.</p>
        <label>Pegar un trabajo<textarea rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'{"titulo": "…", "guion": "…"}'} /></label>
        <button type="button" className="btn dark" disabled={busy || !paste.trim()} onClick={() => void keep()}>Guardar en Tu equipo</button>
      </section>
    </div>
  );
}
