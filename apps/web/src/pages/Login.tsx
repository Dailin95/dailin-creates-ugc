import { SALE } from '../lib/edicion';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

const KEY = 'dc-recover';
const HOUR = 3_600_000;
const MIN = 8;

/** Si pediste un código y saliste a leer el correo, al volver sigues en ese paso. Solo guarda el correo. */
function pending(): string {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { email: string; t: number } | null;
    return p && typeof p.email === 'string' && Date.now() - p.t < HOUR ? p.email : '';
  } catch {
    return '';
  }
}
function remember(email: string) {
  try {
    if (email) localStorage.setItem(KEY, JSON.stringify({ email, t: Date.now() }));
    else localStorage.removeItem(KEY);
  } catch {
    /* sin almacenamiento */
  }
}

/** Edición que se vende: el código lo manda la función de la venta (otro proyecto), porque ahí están los correos. */
async function askSale(email: string): Promise<{ error: unknown }> {
  const r = await fetch(import.meta.env.VITE_VENTA_URL as string, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'code', email }) });
  return { error: r.ok ? null : r.status };
}
/** Viene de comprar o del correo de bienvenida: lo primero es pedir su código. */
const isNew = () => SALE && new URLSearchParams(window.location.search).has('nueva');

export function Login() {
  const { session, loading, signIn } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<'in' | 'ask' | 'code'>(() => (pending() ? 'code' : isNew() ? 'ask' : 'in'));
  const [email, setEmail] = useState(pending);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [verified, setVerified] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Con el código ya hay sesión: no salir hasta guardar la contraseña nueva.
  if (!loading && session && mode !== 'code') return <Navigate to="/centro" replace />;

  const go = (m: 'in' | 'ask' | 'code') => {
    setMode(m);
    setError(null);
    setPassword('');
    if (m === 'in') remember('');
  };

  async function enter() {
    const err = await signIn(email.trim(), password);
    if (!err) return nav('/centro', { replace: true });
    setError(/invalid login credentials/i.test(err) ? 'El correo o la contraseña no coinciden.' : 'No pude conectar. Revisa tu internet e inténtalo otra vez.');
  }

  async function ask() {
    const { error: e } = SALE ? await askSale(email.trim()) : await supabase.functions.invoke('recover', { body: { email: email.trim() } });
    if (e) return setError('No pude pedir el código. Revisa el correo y tu internet, e inténtalo otra vez.');
    remember(email.trim());
    setCode('');
    setVerified(false);
    go('code');
  }

  async function change() {
    if (password.length < MIN) return setError(`Usa al menos ${MIN} caracteres.`);
    if (!verified) {
      const { error: e } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type: 'recovery' });
      if (e) return setError('Ese código no sirve o ya venció. Usa el del último correo o pide otro.');
      setVerified(true);
    }
    const { error: e } = await supabase.auth.updateUser({ password });
    if (e && e.code !== 'same_password') return setError(e.code === 'weak_password' ? 'Esa contraseña es muy fácil de adivinar. Prueba con otra más larga.' : 'El código sirvió, pero no pude guardar la contraseña. Inténtalo otra vez.');
    remember('');
    nav('/centro', { replace: true });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await (mode === 'in' ? enter() : mode === 'ask' ? ask() : change());
    } catch {
      setError('No pude conectar. Revisa tu internet e inténtalo otra vez.');
    }
    setBusy(false);
  }

  const fresh = isNew();
  const TEXT = {
    in: { lead: SALE ? 'Todo tu contenido en un solo lugar' : 'Centro de comando', btn: 'Entrar', wait: 'Entrando…' },
    ask: { lead: fresh ? '¡Bienvenida! Escribe el correo con el que compraste. Te llega un código y creas tu contraseña.' : 'Te envío un código para crear una contraseña nueva.', btn: 'Enviarme el código', wait: 'Enviando…' },
    code: { lead: 'Si ese es el correo de tu Centro, el código te llega en un minuto. Mira también en spam.', btn: 'Guardar y entrar', wait: 'Guardando…' }
  }[mode];

  return (
    <div className="login-wrap">
      <div className="aura" aria-hidden="true" />
      <form className="login" onSubmit={(e) => void onSubmit(e)}>
        <span className="logo big">{SALE ? 'm' : 'd'}</span>
        <h1 className="h1">
          {SALE ? <>Mi <i>Centro</i></> : <>Dailin <i>Creates</i></>}
        </h1>
        <p className="lead">{TEXT.lead}</p>
        {!verified && (
          <label>
            Correo
            <input type="email" autoComplete="username" autoCapitalize="none" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        )}
        {mode === 'code' && !verified && (
          <label>
            Código del correo
            <input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} />
          </label>
        )}
        {mode !== 'ask' && (
          <label>
            {mode === 'code' ? `Contraseña nueva (mínimo ${MIN} caracteres)` : 'Contraseña'}
            <input key={mode} type={show ? 'text' : 'password'} autoComplete={mode === 'code' ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        {mode !== 'ask' && (
          <label className="login-show">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Mostrar contraseña
          </label>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn pink" disabled={busy}>
          {busy ? TEXT.wait : TEXT.btn}
        </button>
        <div className="login-links">
          {mode === 'in' && <button type="button" disabled={busy} onClick={() => go('ask')}>{SALE ? 'Es mi primera vez o la olvidé' : 'Olvidé mi contraseña'}</button>}
          {SALE && mode === 'in' && <a href="/mi-centro/">Todavía no lo tengo</a>}
          {mode === 'code' && !verified && <button type="button" disabled={busy} onClick={() => go('ask')}>Pedir otro código</button>}
          {mode !== 'in' && !verified && <button type="button" disabled={busy} onClick={() => go('in')}>Volver a entrar</button>}
        </div>
      </form>
    </div>
  );
}
