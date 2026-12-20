import { useState } from 'react';
import { useToast } from '../lib/toast';
import './refresh.css';

// Vuelve a cargar los datos de la pantalla y busca una versión nueva de la app.
// Si hay versión nueva, la app se recarga sola para usarla.
export function RefreshButton({ onRefresh }: { onRefresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function go() {
    if (busy) return;
    setBusy(true);
    let reloading = false;
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
      if (reg) {
        const had = navigator.serviceWorker.controller;
        const onChange = () => {
          if (had && !reloading) {
            reloading = true;
            window.location.reload();
          }
        };
        navigator.serviceWorker.addEventListener('controllerchange', onChange);
        await reg.update();
        await new Promise((r) => setTimeout(r, 1200));
        navigator.serviceWorker.removeEventListener('controllerchange', onChange);
      }
    } catch {
      /* sin conexión o sin service worker: se actualizan solo los datos */
    }
    if (!reloading) {
      onRefresh();
      toast('Datos actualizados');
    }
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
