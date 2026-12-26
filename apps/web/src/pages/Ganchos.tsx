import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../lib/toast';
import { matches } from '../lib/match';
import { FindAll } from '../components/Palette';
import { Formulas } from '../components/Formulas';
import { HOOK_KINDS, addHook, askTeam, dropResource, hookKind, listHooks, type Hook, type HookKind } from '../lib/inspo';
import { Pager, usePages } from '../components/Pager';
import './estratega.css';

/** Todos los ganchos en un lugar: los que guardas y los que ya tienen tus piezas. */
export function Ganchos() {
  const toast = useToast();
  const [all, setAll] = useState<Hook[] | null>(null);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<HookKind | ''>('');
  const [text, setText] = useState('');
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
  const pages = usePages(list, `ganchos|${kind}|${q}`);
  return (
    <div>
      <h1 className="h1">Ganchos</h1>
      {error && <div className="error">{error}</div>}
      <div className="hk-more">
      <details className="card"><summary>Hacer un guion con una fórmula</summary><Formulas /></details>
      <details className="card"><summary>Guardar o pedir ganchos</summary>
      <section className="form">
        <label>Guardar un gancho<input value={text} maxLength={200} placeholder="Escribe o pega el gancho" onChange={(e) => setText(e.target.value)} /></label>
        <div className="actions">
          <button type="button" className="btn pink small" disabled={!text.trim()} onClick={() => void save()}>Guardar</button>
          <button type="button" className="btn ghost small" onClick={() => void askTeam('Alma: 10 ganchos nuevos para mis próximos videos, en mi voz').then((ok) => toast(ok ? 'Pedido a Alma. Llegan a Tu equipo.' : 'No se pudo pedir.', ok ? 'ok' : 'error'))}>Pedir 10 a Alma</button>
        </div>
      </section>
      </details>
      </div>
      <input className="mm-find" type="search" value={q} placeholder="Buscar un gancho" aria-label="Buscar un gancho" onChange={(e) => { setQ(e.target.value); }} />
      <FindAll q={q} />
      <div className="mm-tabs">
        {[{ id: '' as const, label: 'Todos' }, ...HOOK_KINDS].map((k) => <button type="button" key={k.id} className={`chip-btn${kind === k.id ? ' on' : ''}`} aria-pressed={kind === k.id} onClick={() => { setKind(k.id); }}>{k.label}</button>)}
      </div>
      {all === null && <div className="skeleton" />}
      {all && list.length === 0 && <div className="empty">Nada por aquí. Prueba con otra palabra.</div>}
      {list.length > 0 && <div className="card pg-list">
        {pages.shown.map((h) => (
          <div key={h.id} className="pg-row hk-row">
            <span><b>{h.text}</b><small>{h.from}</small></span>
            {h.own && <button type="button" className="btn ghost small" aria-label={`Borrar «${h.text}»`} onClick={() => window.confirm('¿Borrar este gancho?') && void dropResource(h.id).then(load).catch((e: Error) => toast(e.message, 'error'))}>Borrar</button>}
            <button type="button" className="btn dark small" aria-label={`Copiar «${h.text}»`} onClick={() => void copy(h.text)}>Copiar</button>
          </div>
        ))}
      </div>}
      <Pager {...pages} />
    </div>
  );
}
