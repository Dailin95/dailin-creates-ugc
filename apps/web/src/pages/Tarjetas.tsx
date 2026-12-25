import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ART } from '../lib/cardlist';
import { BASE, missingArt, prepareArt, supported, uploadArt } from '../lib/cardart';
import { useToast } from '../lib/toast';
import './tarjetas.css';

/** La puerta a Card Studio, la app de tarjetas. La app vive aparte, en `/tarjetas/`. */
export function Tarjetas() {
  const toast = useToast();
  const [params] = useSearchParams();
  const asked = params.get('abrir') === '1';
  const [missing, setMissing] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const auto = useRef(false);

  const load = useCallback(async () => {
    try {
      setMissing((await missingArt()).length);
    } catch {
      setError('No pude revisar tus diseños. Revisa tu internet y prueba otra vez.');
    }
  }, []);
  useEffect(() => void load(), [load]);

  const open = useCallback(async () => {
    setError('');
    setBusy('Abriendo…');
    try {
      await prepareArt((n, of) => setBusy(`Preparando ${n} de ${of}…`));
      window.location.assign(BASE);
    } catch (e) {
      setBusy('');
      setError((e as Error).message);
    }
  }, []);
  // Si llegaste desde la app y faltaba preparar este dispositivo, sigue sola.
  useEffect(() => {
    if (!asked || missing !== 0 || auto.current || !supported()) return;
    auto.current = true;
    void open();
  }, [asked, missing, open]);
  // Al volver con «Atrás», el teléfono puede enseñar la página como quedó.
  useEffect(() => {
    const back = (e: PageTransitionEvent) => { if (e.persisted) setBusy(''); };
    window.addEventListener('pageshow', back);
    return () => window.removeEventListener('pageshow', back);
  }, []);

  async function upload(files: File[]) {
    if (!files.length) return;
    setError('');
    setBusy('Leyendo…');
    try {
      const n = await uploadArt(files, (i, of) => setBusy(`Subiendo ${i} de ${of}…`));
      toast(`${n} diseños guardados en tu cuenta.`);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy('');
    await load();
  }

  const ready = missing === 0;
  return (
    <div className="tj">
      <h1 className="h1">Card Studio</h1>
      <p className="lead">Tu app de tarjetas e invitaciones de Pop &amp; Peel. Pones las fotos y las palabras, y se envía una tarjeta que se abre con los dedos.</p>
      {error && <div className="error" role="alert">{error} {missing === null && <button type="button" className="btn ghost small" onClick={() => { setError(''); void load(); }}>Reintentar</button>}</div>}
      {missing === null && !error && <div className="skeleton" />}
      {!supported() && <div className="error">Este navegador no puede abrir Card Studio. Ábrelo en Safari o Chrome, sin ventana privada.</div>}
      {missing !== null && supported() && (
        <section className="card tj-card">
          <img src={`${BASE}icons/icon-192.png`} alt="" width={84} height={84} />
          <div>
            <h2>{ready ? 'Lista para usar' : missing === ART.length ? 'Falta subir tus diseños' : `Faltan ${missing} de ${ART.length} diseños`}</h2>
            <p className="muted">{ready ? 'Tus tarjetas quedan guardadas en este dispositivo.' : 'Se suben una sola vez y quedan privados en tu cuenta. Escoge «disenos-tarjetas.zip».'}</p>
          </div>
          {ready ? (
            <button type="button" className="btn dark" disabled={Boolean(busy)} onClick={() => void open()}>{busy || 'Abrir Card Studio'}</button>
          ) : (
            <label className={`btn dark${busy ? ' off' : ''}`}>{busy || 'Subir mis diseños'}<input type="file" accept=".zip,application/zip,image/webp" multiple disabled={Boolean(busy)} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void upload(f); }} /></label>
          )}
        </section>
      )}
    </div>
  );
}
