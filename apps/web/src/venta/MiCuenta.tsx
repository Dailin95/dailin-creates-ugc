import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { linksLink, mediaKitLink, pageName, portfolioLink, setPageName } from '../lib/share';
import { localUse, sweepLocal } from '../lib/drive.local';
import { useToast } from '../lib/toast';
import './venta.css';

const TOP = 60 * 1024 * 1024;
const TABLES = ['settings', 'brand_notes', 'content_ideas', 'scripts', 'studio_pieces', 'calendar_items', 'carousel_drafts', 'brands', 'brand_contacts', 'interactions', 'opportunities', 'campaigns', 'deliverables', 'contracts', 'documents', 'rate_cards', 'transactions', 'inquiries', 'email_drafts', 'resources', 'social_accounts', 'video_results', 'portfolio_settings', 'portfolio_items', 'media_kits', 'link_pages', 'agent_packages', 'agent_steps'];
const mb = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.round(n / 1e6)} MB`);

/** Lee el nombre de su página al abrir la app, para que sus enlaces salgan bien. */
export async function loadPageName(): Promise<string> {
  const { data } = await supabase.from('members').select('handle').maybeSingle();
  setPageName((data as { handle: string | null } | null)?.handle ?? '');
  return pageName();
}

/** Ajustes de la edición que se vende: nombre de la página, espacio, copia de sus datos y borrar la cuenta. */
export function MiCuenta() {
  const toast = useToast();
  const [h, setH] = useState(pageName());
  const [used, setUsed] = useState<number | null>(null);
  const [vid, setVid] = useState<{ count: number; bytes: number } | null>(null);
  const [busy, setBusy] = useState('');
  const [bye, setBye] = useState(false);
  const [word, setWord] = useState('');
  useEffect(() => {
    void loadPageName().then(setH);
    void supabase.rpc('my_space').then(({ data }) => setUsed(typeof data === 'number' ? data : null));
    void sweepLocal().catch(() => 0).then(() => localUse()).then(setVid, () => undefined);
  }, []);

  async function name() {
    setBusy('name');
    const { data, error } = await supabase.rpc('set_handle', { p: h });
    setBusy('');
    if (error) return toast(error.code === 'P0001' ? error.message : 'No se pudo guardar. Prueba otra vez.', 'error');
    setPageName(String(data));
    setH(String(data));
    toast('Nombre guardado. Tus enlaces ya lo usan.');
  }
  async function download() {
    setBusy('copy');
    const out: Record<string, unknown> = { fecha: new Date().toISOString() };
    for (const t of TABLES) {
      const rows: unknown[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from(t).select('*').range(from, from + 999);
        if (error) { setBusy(''); return toast('No se pudo hacer la copia completa. Prueba con mejor señal.', 'error'); }
        rows.push(...(data ?? []));
        if ((data ?? []).length < 1000) break;
      }
      out[t] = rows;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
    a.download = `mi-centro-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
    setBusy('');
    toast('Copia lista. Guárdala en un lugar seguro.');
  }
  async function erase() {
    setBusy('erase');
    const { error } = await supabase.functions.invoke('cuentas', { body: { action: 'erase', confirm: word.trim().toUpperCase() } });
    setBusy('');
    if (error) return toast('No se pudo borrar. Prueba otra vez o escríbenos.', 'error');
    await supabase.auth.signOut({ scope: 'local' });
    window.location.assign('/mi-centro/');
  }
  return (
    <>
      <div className="card form">
        <h2>Tu página pública</h2>
        <label>Nombre de tu página<input value={h} autoCapitalize="none" autoCorrect="off" maxLength={30} placeholder="tu-nombre" onChange={(e) => setH(e.target.value)} /></label>
        <button type="button" className="btn dark small" disabled={busy === 'name' || h.trim().length < 3} onClick={() => void name()}>Guardar nombre</button>
        {pageName() ? <p className="muted">Portafolio: {portfolioLink()}<br />Links: {linksLink()}<br />Media kit: {mediaKitLink()}<br />Si cambias el nombre, los enlaces anteriores dejan de abrir.</p> : <p className="muted">Escoge un nombre para que tu portafolio, tus links y tu media kit tengan su enlace. Solo se ve lo que publiques.</p>}
      </div>
      <div className="card form">
        <h2>Tu espacio</h2>
        {used !== null && <><p>Fotos, diseños y portafolio: {mb(used)} de 60 MB</p><div className="sp-bar"><i style={{ width: `${Math.min(100, (used / TOP) * 100)}%` }} /></div></>}
        {vid && <p>Videos en este dispositivo: {vid.count ? `${vid.count} (${mb(vid.bytes)})` : 'ninguno todavía'}</p>}
        <p className="muted">Tus videos se quedan en el dispositivo donde los grabaste o subiste: no pasan a otro y se pierden si borras los datos del navegador. Guarda tus videos terminados en tus fotos.</p>
      </div>
      <div className="card form">
        <h2>Copia de tus datos</h2>
        <p className="muted">Un archivo con todo lo que has escrito: guiones, marcas, calendario, cotizaciones y más. No lleva videos ni fotos.</p>
        <button type="button" className="btn dark small" disabled={busy === 'copy'} onClick={() => void download()}>{busy === 'copy' ? 'Preparando…' : 'Descargar mi copia'}</button>
      </div>
      <div className="card form">
        <h2>Borrar mi cuenta</h2>
        {!bye ? <button type="button" className="btn ghost small" onClick={() => setBye(true)}>Quiero borrar mi cuenta</button> : (
          <>
            <p>Se borra todo lo tuyo y no se puede deshacer. Descarga tu copia antes. Escribe BORRAR para confirmar.</p>
            <label>Confirmar<input value={word} autoCapitalize="characters" onChange={(e) => setWord(e.target.value)} /></label>
            <div className="actions"><button type="button" className="btn dark small" disabled={busy === 'erase' || word.trim().toUpperCase() !== 'BORRAR'} onClick={() => void erase()}>Borrar todo</button><button type="button" className="btn ghost small" onClick={() => { setBye(false); setWord(''); }}>No borrar</button></div>
          </>
        )}
      </div>
    </>
  );
}
