import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ContractPaper, printPaper, type Signature } from '../components/ContractPaper';
import type { Snapshot } from '../lib/contracts';
import { supabase } from '../lib/supabase';
import './docs.css';

type View = { contract: Snapshot; hash: string; signed: Signature; marked: boolean };
const T = {
  es: { read: 'Lee el contrato completo y firma al final.', done: 'Contrato firmado. Guarda tu copia.', sign: 'Firmar el contrato', name: 'Tu nombre completo', agree: 'Leí el contrato, lo acepto y quiero firmarlo de forma electrónica.', btn: 'Firmar', busy: 'Firmando…', pdf: 'Guardar PDF', note: 'Al firmar guardamos tu nombre, la fecha, la hora y la dirección IP como constancia.', change: '¿Quieres cambiar algo? Responde al correo antes de firmar.' },
  en: { read: 'Please read the full contract and sign at the end.', done: 'Contract signed. Save your copy.', sign: 'Sign the contract', name: 'Your full name', agree: 'I have read the contract, I accept it and I want to sign it electronically.', btn: 'Sign', busy: 'Signing…', pdf: 'Save PDF', note: 'When you sign, we keep your name, the date, the time and your IP address as a record.', change: 'Would you like to change something? Reply to the email before signing.' }
};

async function call(body: Record<string, unknown>): Promise<View> {
  const { data, error } = await supabase.functions.invoke('pay', { body });
  if (error) {
    let msg = 'No se pudo abrir. Revisa tu internet e intenta otra vez. / Could not open. Check your connection and try again.';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) msg = ((await ctx.json()) as { error?: string }).error ?? msg;
    } catch { /* sin detalle */ }
    throw new Error(msg);
  }
  return data as View;
}

/** Página pública: solo se abre con el link secreto del contrato. */
export function ContratoPublico() {
  const { token } = useParams();
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState('');
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex,nofollow';
    document.head.append(m);
    call({ action: 'contract-view', token }).then((x) => { setV(x); document.title = `${x.contract.title} · Dailin Creates UGC`; }, (e: Error) => setErr(e.message));
    return () => m.remove();
  }, [token]);

  async function sign() {
    setBusy(true);
    setErr('');
    try {
      setV(await call({ action: 'contract-sign', token, name, agree, hash: v?.hash }));
      window.scrollTo({ top: 0 });
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  if (!v) return <main className="pub-contract">{err ? <p role="alert" className="pub-box">{err}</p> : <p className="pub-box">…</p>}</main>;
  const t = T[v.contract.lang];
  const done = Boolean(v.signed) || v.marked;
  return (
    <main className="pub-contract" lang={v.contract.lang}>
      <div className="pub-box pub-top"><p role="status">{done ? <b>✓ {t.done}</b> : t.read}</p><button className="pub-btn light" onClick={printPaper}>{t.pdf}</button></div>
      <ContractPaper c={v.contract} signed={v.signed} />
      {!done && (
        <form className="pub-box" onSubmit={(e) => { e.preventDefault(); void sign(); }}>
          <h2>{t.sign}</h2>
          <label>{t.name}<input required minLength={3} maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="pub-check"><input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>{t.agree}</span></label>
          {err && <p role="alert" className="pub-err">{err}</p>}
          <button className="pub-btn" disabled={busy || !agree || name.trim().length < 3}>{busy ? t.busy : t.btn}</button>
          <p className="pub-small">{t.note}</p>
          <p className="pub-small">{t.change}</p>
        </form>
      )}
    </main>
  );
}
