import { FindAll } from '../components/Palette';
import { matches } from '../lib/match';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { HUBS, MODULES, hubOf, iconOf } from '../lib/modules';
import { useAuth } from '../lib/auth';
import { Icon } from '../components/Icon';

const GROUPS = Array.from(new Set(HUBS.map((h) => h.group)));

/** Todo el Centro en una pantalla: cada puesto lleva sus pantallas en pestañas. */
export function More() {
  const { signOut } = useAuth();
  const [q, setQ] = useState('');
  const t = q.trim();
  const list = t ? MODULES.filter((m) => matches(`${m.label} ${m.group} ${hubOf(m.to)?.label ?? ''}`, t)) : [];
  return (
    <>
      <h1 className="h1">Menú</h1>
      <input className="mm-find" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pantalla" aria-label="Buscar pantalla" />
      <FindAll q={q} />
      {t ? (
        <div className="mm-grid">
          {list.map((m) => <Link key={m.to} to={m.to} className="mm-tile"><Icon d={m.icon} />{m.label.replace(/\s*\(.*\)$/, '')}</Link>)}
        </div>
      ) : GROUPS.map((g) => (
        <section key={g} className="mm-group" aria-label={g}>
          <h2>{g}</h2>
          <div className="mm-list">
            {HUBS.filter((h) => h.group === g).map((h) => (
              <Link key={h.label} to={h.tabs[0].to} className="mm-row"><Icon d={iconOf(h)} /><span><b>{h.label}</b><small>{h.hint}</small></span></Link>
            ))}
          </div>
        </section>
      ))}
      {t && list.length === 0 && <p className="muted">Nada coincide.</p>}
      <button className="btn ghost small mm-out" onClick={() => void signOut()}>
        Cerrar sesión
      </button>
    </>
  );
}
