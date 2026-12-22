import { useState } from 'react';
import { useToast } from '../lib/toast';
import { isOld, updateApp } from '../lib/version';
import './refresh.css';

// Vuelve a cargar los datos de la pantalla y busca una versión nueva de la app.
// Si hay versión nueva, la app se recarga sola para usarla.
export function RefreshButton({ onRefresh }: { onRefresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function go() {
    if (busy) return;
    setBusy(true);
    if (await isOld()) {
      toast('Bajando la versión nueva…');
      return void updateApp();
    }
    onRefresh();
    toast('Datos actualizados. Ya tienes la última versión.');
    setBusy(false);
  }

  return (
    <button type="button" className={`rf-btn${busy ? ' busy' : ''}`} onClick={() => void go()} aria-label="Actualizar y sincronizar" disabled={busy}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12a9 9 0 1 1-3-6.7" />
        <path d="M21 3v6h-6" />
      </svg>
    </button>
  );
}
