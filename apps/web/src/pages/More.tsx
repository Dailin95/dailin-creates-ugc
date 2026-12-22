import { FindAll } from '../components/Palette';
import { matches } from '../lib/match';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MODULES, type Module } from '../lib/modules';
import { useAuth } from '../lib/auth';
import { Icon } from '../components/Icon';

const GROUPS = Array.from(new Set(MODULES.map((m) => m.group)));
const KEY = 'dc-menu-group';

function Tile({ m }: { m: Module }) {
  // El detalle entre paréntesis solo hace falta en el menú lateral.
  const label = m.label.replace(/\s*\(.*\)$/, '');
  return m.to ? (
    <Link to={m.to} className="mm-tile">
      <Icon d={m.icon} />
      {label}
    </Link>
  ) : (
    <span className="mm-tile soon" aria-disabled="true">
      <Icon d={m.icon} />
      {label}
      <small>Pronto</small>
    </span>
  );
}

export function More() {
  const { signOut } = useAuth();
  const [q, setQ] = useState('');
  const [group, setGroupRaw] = useState(() => {
    try {
      const g = sessionStorage.getItem(KEY);
      return g && GROUPS.includes(g) ? g : 'Crear';
    } catch {
      return 'Crear';
    }
  });
  const setGroup = (g: string) => {
    setQ('');
    setGroupRaw(g);
    try {
      sessionStorage.setItem(KEY, g);
    } catch {
      /* sin almacenamiento */
    }
  };
  const t = q.trim();
  const list = t ? MODULES.filter((m) => matches(`${m.label} ${m.group}`, t)) : MODULES.filter((m) => m.group === group);
  return (
    <>
      <h1 className="h1">Menú</h1>
      <input className="mm-find" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pantalla" aria-label="Buscar pantalla" />
      <FindAll q={q} />
      <div className="mm-tabs">
        {GROUPS.map((g) => (
          <button key={g} type="button" className={`chip-btn${!t && g === group ? ' on' : ''}`} aria-pressed={!t && g === group} onClick={() => setGroup(g)}>
            {g}
          </button>
        ))}
      </div>
      <div className="mm-grid">
        {list.map((m) => (
          <Tile key={m.label} m={m} />
        ))}
      </div>
      {list.length === 0 && <p className="muted">Nada coincide.</p>}
      <button className="btn ghost small mm-out" onClick={() => void signOut()}>
        Cerrar sesión
      </button>
    </>
  );
}
