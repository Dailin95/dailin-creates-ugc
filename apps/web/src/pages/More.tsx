import { Link } from 'react-router-dom';
import { MODULES } from '../lib/modules';
import { useAuth } from '../lib/auth';
import { Icon } from '../components/Icon';

export function More() {
  const { signOut } = useAuth();
  return (
    <>
      <h1 className="h1">Más</h1>
      <p className="lead">Los módulos marcados como "Pronto" aún no están construidos.</p>
      <div className="list">
        {MODULES.map((m) =>
          m.to ? (
            <Link key={m.label} to={m.to} className="row">
              <Icon d={m.icon} /> {m.label}
            </Link>
          ) : (
            <div key={m.label} className="row soon" aria-disabled="true">
              <Icon d={m.icon} /> {m.label} <small>Pronto</small>
            </div>
          )
        )}
      </div>
      <button className="btn dark" onClick={() => void signOut()}>
        Cerrar sesión
      </button>
    </>
  );
}
