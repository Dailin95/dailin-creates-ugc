import { NavLink, Outlet } from 'react-router-dom';
import { MODULES } from '../lib/modules';
import { Icon } from './Icon';

export function Shell() {
  const groups = Array.from(new Set(MODULES.map((m) => m.group)));
  return (
    <div className="shell">
      <nav className="side" aria-label="Navegación">
        <div className="brand">
          <span className="logo">d</span>
          <span className="brand-name">
            Dailin
            <br />
            <i>Creates</i>
          </span>
        </div>
        {groups.map((g) => (
          <div key={g}>
            <div className="group">{g}</div>
            {MODULES.filter((m) => m.group === g).map((m) =>
              m.to ? (
                <NavLink key={m.label} to={m.to} end={m.to === '/centro'} className="item">
                  <Icon d={m.icon} />
                  {m.label}
                </NavLink>
              ) : (
                <span key={m.label} className="item soon" aria-disabled="true">
                  <Icon d={m.icon} />
                  {m.label}
                  <small>Pronto</small>
                </span>
              )
            )}
          </div>
        ))}
      </nav>
      <main className="main">
        <div className="aura" aria-hidden="true" />
        <div className="content">
          <Outlet />
        </div>
      </main>
      <nav className="tabs" aria-label="Principal">
        <NavLink to="/centro" end className="tab">
          <Icon d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z" />
          Inicio
        </NavLink>
        <NavLink to="/centro/marcas" className="tab">
          <Icon d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
          Marcas
        </NavLink>
        <NavLink to="/centro/mas" className="tab">
          <Icon d="M5 12h.01M12 12h.01M19 12h.01" />
          Más
        </NavLink>
      </nav>
    </div>
  );
}
