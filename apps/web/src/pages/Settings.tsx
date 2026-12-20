import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../lib/auth';
import { connectDrive, driveConnected } from '../lib/drive';
import { applyMotion, loadPrefs, pullPrefs, pushPrefs, type Prefs } from '../lib/prefs';
import { FORMATS, PRESETS, drawCaption, loadStyle, type SubStyle } from '../lib/substyle';
import { useToast } from '../lib/toast';

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Settings() {
  const { session, signOut } = useAuth();
  const toast = useToast();
  const [saved, setSaved] = useState<Prefs>(loadPrefs);
  const [draft, setDraft] = useState<Prefs>(loadPrefs);
  const [savedSub, setSavedSub] = useState<SubStyle>(loadStyle);
  const [sub, setSub] = useState<SubStyle>(loadStyle);
  const [phase, setPhase] = useState<'idle' | 'busy' | 'done'>('idle');
  const [drive, setDrive] = useState(driveConnected());
  const [error, setError] = useState('');
  const preview = useRef<HTMLCanvasElement>(null);

  // Trae lo último guardado en la nube (por si lo cambiaste desde otro dispositivo).
  useEffect(() => {
    void pullPrefs().then((p) => {
      if (!p) return;
      setSaved(p);
      setDraft(p);
      const s = loadStyle();
      setSavedSub(s);
      setSub(s);
    });
  }, []);

  // Ejemplo en vivo de cómo se ven los subtítulos.
  useEffect(() => {
    const c = preview.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const W = 960;
    const H = 540;
    c.width = W;
    c.height = H;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#d9c7f5');
    bg.addColorStop(1, '#ffb6d5');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    drawCaption(g, sub, { start: 0, end: 2, text: 'Así se verán tus subtítulos', keep: true }, 1.1, W, H);
  }, [sub]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved) || JSON.stringify(sub) !== JSON.stringify(savedSub);
  const up = (p: Partial<Prefs>) => setDraft((d) => ({ ...d, ...p }));

  async function save() {
    setError('');
    setPhase('busy');
    const err = await pushPrefs(draft, sub);
    if (err) {
      setPhase('idle');
      setError(err);
      toast('No se pudo guardar', 'error');
      return;
    }
    applyMotion(draft);
    setSaved(draft);
    setSavedSub(sub);
    setPhase('done');
    toast('Ajustes guardados');
    setTimeout(() => setPhase('idle'), 1400);
  }

  function discard() {
    setDraft(saved);
    setSub(savedSub);
    applyMotion(saved);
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
          <input value={draft.name} onChange={(e) => up({ name: e.target.value })} placeholder="Dailin" autoComplete="name" />
        </label>
        <label>
          Correo de la cuenta
          <input value={session?.user.email ?? ''} readOnly />
        </label>
        <label>
          Idioma de la app
          <select value={draft.lang} onChange={(e) => up({ lang: e.target.value as Prefs['lang'] })}>
            <option value="es">Español</option>
            <option value="en">English</option>
          </select>
        </label>
      </div>

      <div className="card form">
        <h2>Video</h2>
        <label>
          Tamaño por defecto al exportar
          <select value={draft.fmtId} onChange={(e) => up({ fmtId: e.target.value })}>
            {FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label} · {f.note}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cómo llenar el cuadro
          <select value={draft.fit} onChange={(e) => up({ fit: e.target.value as Prefs['fit'] })}>
            <option value="cover">Llenar el cuadro</option>
            <option value="contain">Ajustar (con barras)</option>
          </select>
        </label>
        <p className="muted">Estilo de subtítulos por defecto</p>
        <div className="actions" style={{ flexWrap: 'wrap', margin: '8px 0' }}>
          {PRESETS.map((p) => (
            <button key={p.name} type="button" className="btn ghost small" onClick={() => setSub(p.style)}>
              {p.name}
            </button>
          ))}
        </div>
        <canvas ref={preview} style={{ width: '100%', maxWidth: 480, borderRadius: 16, display: 'block' }} />
        <p className="muted">Para afinar letra, colores y efectos, abre Montaje: ahí lo que cambies se guarda como tu estilo.</p>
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

      <div className="card form">
        <h2>Conexiones</h2>
        <div className="row" style={{ marginBottom: 0 }}>
          <span>
            Google Drive (cuenta UGC)
            <br />
            <small style={{ marginLeft: 0, fontWeight: 400 }}>{drive ? 'Conectado en esta sesión.' : 'No conectado. Se conecta cuando lo necesitas.'}</small>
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
        </div>
      </div>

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
