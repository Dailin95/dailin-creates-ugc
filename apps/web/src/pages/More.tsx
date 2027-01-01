import { FindAll } from '../components/Palette';
import { matches } from '../lib/match';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { HUBS, MODULES, hubOf, iconOf, whatOf } from '../lib/modules';
import { useAuth } from '../lib/auth';
import { Icon } from '../components/Icon';
import './menu.css';

const GROUPS = Array.from(new Set(HUBS.map((h) => h.group)));

/** Todo el Centro en una pantalla, cada sección dice qué pantallas tiene y, al abrirla, para qué sirve cada una. */
export function More() {
  const { signOut } = useAuth();
  const [q, setQ] = useState('');
  const [g, setG] = useState('');
  const t = q.trim();
  const list = t ? MODULES.filter((m) => matches(`${m.label} ${m.group} ${hubOf(m.to)?.label ?? ''} ${whatOf(m.to)}`, t)) : [];
  return (
    <>
      <h1 className="h1">Menú</h1>
      <input className="mm-find" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Qué buscas? Ej.: colores, precios" aria-label="Buscar pantalla" />
      <FindAll q={q} />
      {t ? (
        <ul className="mn-hits">
          {list.map((m) => <li key={m.to}><Link to={m.to}><b>{m.label.replace(/\s*\(.*\)$/, '')}</b><small>{whatOf(m.to)}{hubOf(m.to) ? ` · en ${hubOf(m.to)!.label}` : ''}</small></Link></li>)}
        </ul>
      ) : (
        <>
          <div className="mn-groups" role="group" aria-label="Ver solo una parte">
            {['', ...GROUPS].map((x) => <button key={x} type="button" className={`chip-btn${g === x ? ' on' : ''}`} aria-pressed={g === x} onClick={() => setG(x)}>{x || 'Todo'}</button>)}
          </div>
          {GROUPS.filter((x) => !g || x === g).map((x) => (
            <section key={x} className="mn-group" aria-label={x}>
              <h2>{x}</h2>
              <div className="mn-grid">
                {HUBS.filter((h) => h.group === x).map((h) => {
                  const tabs = h.tabs.filter((s) => !s.inner);
                  // Una sola pantalla: se entra de un toque.
                  if (tabs.length === 1) return <Link key={h.label} to={tabs[0].to} className="mn-hub mn-one"><Icon d={iconOf(h)} /><span><b>{h.label}</b><small>{whatOf(tabs[0].to)}</small></span></Link>;
                  return (
                    <details key={`${h.label}${g}`} className="mn-hub" open={!!g}>
                      <summary><Icon d={iconOf(h)} /><span><b>{h.label}</b><small>{tabs.map((s) => s.label).join(', ')}</small></span></summary>
                      <ul>
                        {tabs.map((s) => <li key={s.to}><Link to={s.to}><b>{s.label}</b><small>{whatOf(s.to)}</small></Link></li>)}
                      </ul>
                    </details>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
      {t && list.length === 0 && <p className="muted">Ninguna pantalla coincide. Prueba con otra palabra.</p>}
      <button className="btn ghost small mm-out" onClick={() => void signOut()}>
        Cerrar sesión
      </button>
    </>
  );
}
