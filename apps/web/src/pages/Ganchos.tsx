import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../lib/toast';
import { matches } from '../lib/match';
import { FindAll } from '../components/Palette';
import { Formulas } from '../components/Formulas';
import { HOOK_KINDS, addHook, askTeam, dropResource, hookKind, listHooks, type Hook, type HookKind } from '../lib/inspo';
import './estratega.css';

const PAGE = 24;
/** Todos los ganchos en un lugar: los que guardas y los que ya tienen tus piezas. */
export function Ganchos() {
  const toast = useToast();
  const [all, setAll] = useState<Hook[] | null>(null);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<HookKind | ''>('');
  const [text, setText] = useState('');
  const [max, setMax] = useState(PAGE);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      setAll(await listHooks());
    } catch (e) {
      setError((e as Error).message);
      setAll([]);
    }
  }, []);
  useEffect(() => void load(), [load]);
  async function save() {
    try {
      await addHook(text.trim());
      setText('');
      toast('Gancho guardado.');
      await load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }
  async function copy(t: string) {
    try {
      await navigator.clipboard.writeText(t);
      toast('Copiado.');
    } catch {
      toast('No pude copiar. Mantén presionado el texto.', 'error');
    }
  }
  const list = (all ?? []).filter((h) => (!kind || hookKind(h.text) === kind) && (!q.trim() || matches(`${h.text} ${h.from}`, q)));
  return (
    <div>
      <h1 className="h1">Banco de ganchos</h1>
      <p className="lead">{all ? `${all.length} ganchos listos para usar: los que guardas y los de tus piezas.` : 'Cargando tus ganchos…'}</p>
      {error && <div className="error">{error}</div>}
      <Formulas />
      <section className="card form">
        <label>Guardar un gancho<input value={text} maxLength={200} placeholder="Escribe o pega el gancho" onChange={(e) => setText(e.target.value)} /></label>
        <div className="actions">
          <button type="button" className="btn pink small" disabled={!text.trim()} onClick={() => void save()}>Guardar</button>
          <button type="button" className="btn ghost small" onClick={() => void askTeam('Alma: 10 ganchos nuevos para mis próximos videos, en mi voz').then((ok) => toast(ok ? 'Pedido a Alma. Llegan a Tu equipo.' : 'No se pudo pedir.', ok ? 'ok' : 'error'))}>Pedir 10 a Alma</button>
        </div>
      </section>
      <input className="mm-find" type="search" value={q} placeholder="Buscar un gancho" aria-label="Buscar un gancho" onChange={(e) => { setQ(e.target.value); setMax(PAGE); }} />
      <FindAll q={q} />
      <div className="mm-tabs">
        {[{ id: '' as const, label: 'Todos' }, ...HOOK_KINDS].map((k) => <button type="button" key={k.id} className={`chip-btn${kind === k.id ? ' on' : ''}`} aria-pressed={kind === k.id} onClick={() => { setKind(k.id); setMax(PAGE); }}>{k.label}</button>)}
      </div>
      {all === null && <div className="skeleton" />}
      {all && list.length === 0 && <div className="empty">Nada por aquí. Prueba con otra palabra.</div>}
      <div className="hk-grid">
        {list.slice(0, max).map((h) => (
          <article key={h.id} className="card hk">
            <p>{h.text}</p>
            <small>{h.from}</small>
            <div className="actions">
              <button type="button" className="btn dark small" onClick={() => void copy(h.text)}>Copiar</button>
              {h.own && <button type="button" className="btn ghost small" onClick={() => window.confirm('¿Borrar este gancho?') && void dropResource(h.id).then(load).catch((e: Error) => toast(e.message, 'error'))}>Borrar</button>}
            </div>
          </article>
        ))}
      </div>
      {list.length > max && <button type="button" className="btn ghost" onClick={() => setMax((m) => m + PAGE)}>Ver más ({list.length - max})</button>}
    </div>
  );
}
