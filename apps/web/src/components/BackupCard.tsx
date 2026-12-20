import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';

/** Respaldo de todos los datos en Drive: cada domingo solo, o ahora con un toque. */
export function BackupCard() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<{ name: string; link: string; rows: number } | null>(null);

  async function run() {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('backup', { body: {} });
    setBusy(false);
    if (error || !data?.link) {
      let m = 'No se pudo hacer el respaldo.';
      try {
        const ctx = (error as { context?: Response } | null)?.context;
        if (ctx) m = ((await ctx.json()) as { error?: string }).error ?? m;
      } catch { /* sin detalle */ }
      return toast(m, 'error');
    }
    setLast(data as { name: string; link: string; rows: number });
    toast('Respaldo guardado en Drive');
  }

  return (
    <div className="card form">
      <h2>Respaldo</h2>
      <p className="muted">Cada domingo de madrugada se guarda una copia de todos tus datos (marcas, oportunidades, guiones, documentos…) en tu Drive del proyecto, carpeta «04 Respaldos». Se quedan las últimas 12. Las llaves y tokens nunca se copian.</p>
      <div className="actions" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="btn dark small" disabled={busy} onClick={() => void run()}>{busy ? 'Respaldando…' : 'Respaldar ahora'}</button>
        {last && <a className="btn ghost small" href={last.link} target="_blank" rel="noreferrer">Abrir {last.name}</a>}
      </div>
      {last && <p className="muted">{last.rows} registros guardados.</p>}
    </div>
  );
}
