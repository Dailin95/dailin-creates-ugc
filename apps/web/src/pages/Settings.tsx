import { MiCuenta } from '../venta/MiCuenta';
import { SALE } from '../lib/edicion';
import { me } from '../lib/yo';
import { PushCard } from '../components/PushCard';
import { BackupCard } from '../components/BackupCard';
import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { connectDrive, disconnectDrive, driveConnected } from '../lib/drive';
import { applyLook, applyMotion, loadPrefs, pullPrefs, pushPrefs, type Prefs } from '../lib/prefs';
import { loadStyle } from '../lib/substyle';
import { useToast } from '../lib/toast';

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Settings() {
  const { session, signOut } = useAuth();
  const toast = useToast();
  const [saved, setSaved] = useState<Prefs>(loadPrefs);
  const [draft, setDraft] = useState<Prefs>(loadPrefs);
  const [phase, setPhase] = useState<'idle' | 'busy' | 'done'>('idle');
  const [drive, setDrive] = useState(driveConnected());
  const [error, setError] = useState('');

  // Trae lo último guardado en la nube (por si lo cambiaste desde otro dispositivo).
  useEffect(() => {
    void pullPrefs().then((p) => {
      if (!p) return;
      setSaved(p);
      setDraft(p);
    });
  }, []);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const up = (p: Partial<Prefs>) => setDraft((d) => ({ ...d, ...p }));

  async function save() {
    setError('');
    setPhase('busy');
    const err = await pushPrefs(draft, loadStyle());
    if (err) {
      setPhase('idle');
      setError(err);
      toast('No se pudo guardar', 'error');
      return;
    }
    applyMotion(draft);
    applyLook(draft);
    setSaved(draft);
    setPhase('done');
    toast('Ajustes guardados');
    setTimeout(() => setPhase('idle'), 1400);
  }

  function discard() {
    setDraft(saved);
    applyMotion(saved);
    applyLook(saved);
  }

  return (
    <>
      <h1 className="h1">Ajustes</h1>
      <p className="lead">Tus preferencias se guardan en tu cuenta y te siguen en el iPad, el iPhone y la computadora.</p>
      {error && <div className="error">{error}</div>}

      <div className="card form">
        <h2>Perfil</h2>
        <label>
          Nombre
          <input value={draft.name} onChange={(e) => up({ name: e.target.value })} placeholder={me().first || 'Tu nombre'} autoComplete="name" />
        </label>
        {SALE && <label>
          Tu marca
          <input value={draft.brand} onChange={(e) => up({ brand: e.target.value })} placeholder="Como quieres que salga en tus documentos y correos" />
        </label>}
        {SALE && <label>
          Tu Instagram
          <input value={draft.ig} autoCapitalize="none" autoCorrect="off" onChange={(e) => up({ ig: e.target.value })} placeholder="@tu_usuario" />
        </label>}
        <label>
          Correo de la cuenta
          <input value={session?.user.email ?? ''} readOnly />
        </label>
        <p className="muted" style={{ marginBottom: 0 }}>
          Idioma de la app: español. La versión en inglés es para el portfolio, el media kit y los correos a marcas. Cambiar el idioma de toda la app: Próximamente.
        </p>
      </div>

      <div className="card form">
        <h2>Estilo del Centro</h2>
        <div className="chips" role="group" aria-label="Estilo del Centro">
          {([['cristal', 'Cristal'], ['sol', 'Sol de ventana'], ['cielo', 'Cielo'], ['crema', 'Crema']] as const).map(([k, l]) => (
            <button key={k} type="button" className={`chip-btn${draft.look === k ? ' on' : ''}`} aria-pressed={draft.look === k} onClick={() => { up({ look: k }); applyLook({ ...draft, look: k }); }}>{l}</button>
          ))}
        </div>
        <p className="muted" style={{ marginBottom: 0 }}>Solo cambia tu Centro. Tu portafolio público queda igual.</p>
      </div>

      <div className="card form">
        <h2>Movimiento</h2>
        <div className="row" style={{ marginBottom: 0 }}>
          <span>
            Reducir animaciones
            <br />
            <small style={{ marginLeft: 0, fontWeight: 400 }}>Apaga transiciones y efectos si te marean o gastan batería.</small>
          </span>
          <Switch on={draft.reduceMotion} onChange={(v) => { up({ reduceMotion: v }); applyMotion({ ...draft, reduceMotion: v }); }} label="Reducir animaciones" />
        </div>
      </div>

      {!SALE && <div className="card form">
        <h2>Conexiones</h2>
        <div className="row" style={{ marginBottom: 0 }}>
          <span>
            Google Drive (cuenta UGC)
            <br />
            <small style={{ marginLeft: 0, fontWeight: 400 }}>{drive ? 'Conectado. Se reconecta solo cada vez que abres la app.' : 'No conectado. Conéctalo una sola vez y queda permanente.'}</small>
          </span>
          {!drive && (
            <button
              type="button"
              className="btn dark small"
              onClick={() => {
                connectDrive().then(() => { setDrive(true); toast('Drive conectado'); }).catch((e: Error) => setError(e.message));
              }}
            >
              Conectar
            </button>
          )}
          {drive && (
            <button
              type="button"
              className="btn ghost small"
              onClick={() => {
                if (!window.confirm('¿Desconectar Drive? Tendrás que volver a conectarlo.')) return;
                disconnectDrive().then(() => { setDrive(false); toast('Drive desconectado'); }).catch((e: Error) => setError(e.message));
              }}
            >
              Desconectar
            </button>
          )}
        </div>
      </div>}

      <PushCard />

      {SALE ? <MiCuenta /> : <BackupCard />}

      <div className="card form">
        <h2>Instalar en el iPad o iPhone</h2>
        <p className="muted">En Safari toca Compartir, luego "Añadir a pantalla de inicio". Se abre a pantalla completa, como una app.</p>
      </div>

      <div className="card form">
        <h2>Sesión</h2>
        <button type="button" className="btn ghost" onClick={() => void signOut()}>
          Cerrar sesión
        </button>
      </div>

      {dirty && (
        <div className="save-bar">
          <span>Tienes cambios sin guardar</span>
          <button type="button" className="btn ghost small" style={{ color: '#F3EBDD', borderColor: 'rgba(243,235,221,.5)' }} onClick={discard}>
            Descartar
          </button>
          <button type="button" className={`btn pink small${phase === 'busy' ? ' busy' : ''}`} onClick={() => void save()}>
            Guardar
          </button>
        </div>
      )}
      {!dirty && phase === 'done' && (
        <div className="save-bar">
          <span>Guardado</span>
          <button type="button" className="btn pink small done" tabIndex={-1}>
            Listo
          </button>
        </div>
      )}
    </>
  );
}
