import { SALE } from '../lib/edicion';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { pieceToScript, type PieceLite } from '../lib/pieceScript';
import { useToast } from '../lib/toast';
import { AGENTS, AgentFace, type AgentId } from '../components/AgentFace';
import './equipo.css';

type Pkg = {
  id: string; kind: 'content' | 'brand'; status: string; title: string; audience: string | null; summary: string | null;
  feedback: string | null; feedback_agent: AgentId | null; version: number; piece_id: string | null; created_at: string; updated_at: string;
};
type Step = { id: string; package_id: string; agent: AgentId; version: number; content: string; created_at: string };

const AUD: Record<string, string> = { 'ugc-general': 'UGC general', 'tech-ugc': 'Tech UGC' };
const when = (s: string) => new Date(s).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });
const WHY = ['No es mi estilo', 'No me interesa el tema', 'Se repite', 'Muy difícil de grabar', 'No es para mi audiencia'];
const WHY_BRAND = ['No me gusta la marca', 'No va conmigo', 'Piden demasiado', 'No me convence el mensaje'];
const nameOf = (id: AgentId) => AGENTS.find((a) => a.id === id)?.name ?? id;

export function Equipo() {
  const toast = useToast();
  const [pkgs, setPkgs] = useState<Pkg[]>([]);
  const [steps, setSteps] = useState<Step[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Record<string, AgentId>>({});
  const [asking, setAsking] = useState<string | null>(null);
  const [dropping, setDropping] = useState<string | null>(null);
  const [why, setWhy] = useState('');
  const [note, setNote] = useState('');
  const [who, setWho] = useState<AgentId | ''>('');
  const [idea, setIdea] = useState('');
  const [busy, setBusy] = useState('');
  const [ok, setOk] = useState('');

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('agent_packages')
      .select('id,kind,status,title,audience,summary,feedback,feedback_agent,version,piece_id,created_at,updated_at')
      .neq('status', 'discarded')
      .order('updated_at', { ascending: false })
      .limit(40);
    if (e) {
      setError('No pude cargar el trabajo del equipo.');
      setLoaded(true);
      return;
    }
    const rows = (data ?? []) as Pkg[];
    setPkgs(rows);
    if (rows.length > 0) {
      const { data: st, error: e2 } = await supabase
        .from('agent_steps')
        .select('id,package_id,agent,version,content,created_at')
        .in('package_id', rows.map((r) => r.id))
        .order('version', { ascending: false });
      if (e2) setError('No pude cargar los detalles de cada agente.');
      setSteps((st ?? []) as Step[]);
    }
    setLoaded(true);
  }, []);
  useEffect(() => void load(), [load]);

  // La versión más reciente de cada agente en un paquete.
  const latest = (id: string) => AGENTS.map((a) => steps.find((s) => s.package_id === id && s.agent === a.id)).filter((s): s is Step => Boolean(s));

  async function approve(p: Pkg) {
    setBusy(p.id);
    const { data, error: e } = await supabase.rpc('approve_agent_package', { p_id: p.id });
    if (e) {
      setBusy('');
      return toast(e.message, 'error');
    }
    const r = data as { piece_id: string | null };
    if (p.kind === 'content' && r.piece_id) {
      const { data: pc } = await supabase.from('studio_pieces').select('id,title,hook,story,script,status').eq('id', r.piece_id).maybeSingle();
      const done = pc ? await pieceToScript(pc as PieceLite) : null;
      toast(done ? done.msg : 'Aprobado. Ya está en Series y piezas.', done && !done.ok ? 'error' : 'ok');
    } else toast('Aprobado. El pitch quedó como borrador en Email Studio.');
    setBusy('');
    // Se ve el paso completo un momento antes de que el paquete baje a «Aprobado».
    setOk(p.id);
    await new Promise((r) => setTimeout(r, 1300));
    setOk('');
    await load();
  }

  async function askChanges(p: Pkg) {
    if (!note.trim()) return toast('Escribe qué quieres cambiar.', 'error');
    setBusy(p.id);
    const { error: e } = await supabase.from('agent_packages').update({ status: 'changes', feedback: note.trim(), feedback_agent: who || null, updated_at: new Date().toISOString() }).eq('id', p.id);
    setBusy('');
    if (e) return toast(e.message, 'error');
    setAsking(null);
    setNote('');
    setWho('');
    toast(SALE ? 'Guardado. Dile a Claude: «revisa mis pendientes».' : 'Listo. El equipo lo corrige en su próximo turno.');
    await load();
  }

  /** Descartar guarda el motivo: el equipo lo lee antes de proponer algo nuevo. */
  async function discard(p: Pkg, reason: string) {
    setBusy(p.id);
    const { error: e } = await supabase.from('agent_packages').update({ status: 'discarded', feedback: reason.trim() || null, feedback_agent: null, updated_at: new Date().toISOString() }).eq('id', p.id);
    setBusy('');
    if (e) return toast(e.message, 'error');
    setDropping(null);
    setWhy('');
    toast(reason.trim() ? 'Descartado. El equipo lo tendrá en cuenta.' : 'Descartado.');
    await load();
  }

  async function request() {
    if (!idea.trim()) return;
    setBusy('idea');
    const { error: e } = await supabase.from('agent_packages').insert({ title: idea.trim().slice(0, 200), status: 'requested' });
    setBusy('');
    if (e) return toast(e.message, 'error');
    setIdea('');
    toast(SALE ? 'Pedido guardado. Dile a Claude: «revisa mis pendientes».' : 'Pedido guardado. El equipo lo trabaja en su próximo turno.');
    await load();
  }

  const review = pkgs.filter((p) => p.status === 'review');
  const waiting = pkgs.filter((p) => p.status === 'changes' || p.status === 'requested');
  const approved = pkgs.filter((p) => p.status === 'approved').slice(0, 8);

  return (
    <div className="eq">
      <h1 className="h1">Tu equipo</h1>
      <p className="lead">{SALE ? <>Trabajan con tu propio Claude. <Link to="/centro/conectar" style={{ textDecoration: 'underline' }}>Conéctalo aquí</Link> y te dejan el trabajo por aprobar.</> : 'Se pasan el trabajo entre ellas y te lo dejan listo. Tú solo apruebas.'} Para que suenen a ti, completa <Link to="/centro/mi-marca" style={{ textDecoration: 'underline' }}>Mi cerebro</Link>.</p>
      {error && <div className="error">{error}</div>}

      <div className="eq-team" role="list" aria-label="Agentes">
        {AGENTS.map((a) => {
          const last = steps.filter((s) => s.agent === a.id).sort((x, y) => y.created_at.localeCompare(x.created_at))[0];
          return (
            <div key={a.id} className="card eq-agent" role="listitem">
              <AgentFace id={a.id} size={64} />
              <b>{a.name}</b>
              <span>{a.role}</span>
              <small>{last ? `Último trabajo: ${when(last.created_at)}` : a.does}</small>
            </div>
          );
        })}
      </div>

      <h2 className="ov-h">Por aprobar{review.length > 0 ? ` (${review.length})` : ''}</h2>
      {!loaded && <div className="skeleton" />}
      {loaded && review.length === 0 && <div className="empty">{SALE ? 'Nada por aprobar ahora. Pídeles algo en Claude y aparece aquí.' : 'Nada por aprobar ahora. El equipo trabaja de lunes a viernes por la mañana.'}</div>}
      {review.map((p) => {
        const st = latest(p.id);
        const cur = st.find((s) => s.agent === tab[p.id]) ?? null;
        return (
          <article key={p.id} className="card eq-pkg">
            <div className="eq-meta">
              <span className="chip">{p.kind === 'brand' ? 'Marca' : 'Contenido'}</span>
              {p.audience && <span className="chip">{AUD[p.audience] ?? p.audience}</span>}
              {p.version > 1 && <span className="chip">Versión {p.version}</span>}
              <small>{when(p.updated_at)}</small>
            </div>
            <h3>{p.title}</h3>
            {p.summary && <p>{p.summary}</p>}
            <ol className="eq-tl">
              {st.map((s, i) => {
                const on = cur?.id === s.id;
                return (
                  <li key={s.id} style={{ '--i': i } as CSSProperties}>
                    <span className="eq-nd"><AgentFace id={s.agent} size={44} /><i aria-hidden="true">✓</i></span>
                    <div>
                      <button type="button" className="eq-sbtn" aria-expanded={on} onClick={() => setTab((t) => {
                        const n = { ...t };
                        if (on) delete n[p.id];
                        else n[p.id] = s.agent;
                        return n;
                      })}>
                        <span><b>{nameOf(s.agent)}</b><small>{AGENTS.find((a) => a.id === s.agent)?.does}</small></span>
                        <em>{on ? 'Cerrar' : 'Ver'}</em>
                      </button>
                      <div className={`eq-fold${on ? ' on' : ''}`}><div><div className="eq-text">{s.content}</div></div></div>
                    </div>
                  </li>
                );
              })}
              <li aria-current="step">
                <span className={`eq-you${ok === p.id ? ' ok' : ''}`} aria-hidden="true">{ok === p.id ? '✓' : 'Tú'}</span>
                <div className="eq-now">
                  <b role="status">{ok === p.id ? 'Aprobado por ti' : 'Falta tu aprobación'}</b>
                  {ok !== p.id && <>
            {dropping === p.id ? (
              <div className="eq-ask">
                <p><b>¿Por qué lo descartas?</b> Así no te lo repiten.</p>
                <div className="eq-why">
                  {(p.kind === 'brand' ? WHY_BRAND : WHY).map((w) => <button key={w} type="button" className={`chip-btn${why === w ? ' on' : ''}`} aria-pressed={why === w} onClick={() => setWhy(why === w ? '' : w)}>{w}</button>)}
                </div>
                <label>
                  O con tus palabras
                  <input value={why} onChange={(e) => setWhy(e.target.value)} maxLength={300} />
                </label>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button type="button" className="btn dark small" disabled={busy === p.id} onClick={() => void discard(p, why)}>{why.trim() ? 'Descartar' : 'Descartar sin motivo'}</button>
                  <button type="button" className="btn ghost small" onClick={() => setDropping(null)}>Cancelar</button>
                </div>
              </div>
            ) : asking === p.id ? (
              <div className="eq-ask">
                <label>
                  ¿Qué cambio?
                  <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ejemplo: el gancho más corto" />
                </label>
                <label>
                  ¿Quién lo cambia?
                  <select value={who} onChange={(e) => setWho(e.target.value as AgentId | '')}>
                    <option value="">Que decida el equipo</option>
                    {st.map((s) => <option key={s.agent} value={s.agent}>{nameOf(s.agent)}</option>)}
                  </select>
                </label>
                <div className="actions" style={{ flexWrap: 'wrap' }}>
                  <button type="button" className="btn dark small" disabled={busy === p.id} onClick={() => void askChanges(p)}>Enviar cambios</button>
                  <button type="button" className="btn ghost small" onClick={() => setAsking(null)}>Cancelar</button>
                </div>
              </div>
            ) : (
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button type="button" className={`btn pink${busy === p.id ? ' busy' : ''}`} disabled={Boolean(busy)} onClick={() => void approve(p)}>Aprobar</button>
                <button type="button" className="btn ghost small" onClick={() => { setAsking(p.id); setNote(''); setWho(''); }}>Pedir cambios</button>
                <button type="button" className="btn ghost small" onClick={() => { setDropping(p.id); setWhy(''); }}>Descartar</button>
              </div>
            )}
                  </>}
                </div>
              </li>
            </ol>
          </article>
        );
      })}

      <section className="card form eq-idea">
        <h2>Pídele algo al equipo</h2>
        <label>
          Tema o idea
          <input value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Ejemplo: cómo grabar en un cuarto pequeño" maxLength={200} />
        </label>
        <button type="button" className="btn dark small" disabled={!idea.trim() || busy === 'idea'} onClick={() => void request()}>Pedirlo</button>
      </section>

      {waiting.length > 0 && (
        <>
          <h2 className="ov-h">En manos del equipo</h2>
          {waiting.map((p) => (
            <div key={p.id} className="row">
              <span>
                <b>{p.title}</b>
                <br />
                {p.status === 'requested' ? 'Pedido tuyo, en espera' : `Cambio${p.feedback_agent ? ` para ${nameOf(p.feedback_agent)}` : ''}: ${p.feedback ?? ''}`}
              </span>
              <button type="button" className="btn ghost small" onClick={() => window.confirm(`¿Quitar «${p.title}»?`) && void discard(p, '')}>Quitar</button>
            </div>
          ))}
        </>
      )}

      {approved.length > 0 && (
        <>
          <h2 className="ov-h">Aprobado</h2>
          {approved.map((p) => (
            <Link key={p.id} to={p.kind === 'brand' ? '/centro/email' : '/centro/grabar'} className="row">
              <span><b>{p.title}</b></span>
              <small>{p.kind === 'brand' ? 'Ver el correo' : 'Ir a grabar'}</small>
            </Link>
          ))}
        </>
      )}
    </div>
  );
}
