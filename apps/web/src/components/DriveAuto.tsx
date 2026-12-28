import { SALE } from '../lib/edicion';
import { useEffect, useState } from 'react';
import { driveWide, restoreDrive, widenDrive } from '../lib/drive';
import { scanDrive } from '../lib/drivescan';
import { useToast } from '../lib/toast';

/** Permiso para que el Centro encuentre solo lo que subes a Drive por tu cuenta, y revisar ahora mismo. */
export function DriveAuto() {
  return SALE ? null : <Auto />;
}
function Auto() {
  const toast = useToast();
  const [on, setOn] = useState(driveWide());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void restoreDrive().then(() => setOn(driveWide()));
  }, []);
  async function look() {
    setBusy(true);
    try {
      if (!driveWide()) await widenDrive();
      setOn(true);
      const x = await scanDrive();
      if (x.length) window.dispatchEvent(new CustomEvent('dc:drive-nuevos', { detail: x }));
      else toast('Revisé tu Drive: no hay videos nuevos.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No pude revisar tu Drive. Prueba otra vez.', 'error');
    }
    setBusy(false);
  }
  return (
    <>
      <button type="button" className={on ? 'btn ghost' : 'btn dark'} style={{ width: '100%' }} disabled={busy} onClick={() => void look()}>{busy ? 'Revisando tu Drive…' : on ? 'Revisar Drive ahora' : 'Activar la revisión de Drive'}</button>
      <p className="muted">{on ? 'Mientras el Centro está abierto, reviso tu Drive cada 5 minutos. Los videos nuevos entran solos a su proyecto.' : 'Así encuentro solo los videos que subas a Drive y los pongo en su proyecto. Google te pedirá permiso para ver los archivos de tu Drive de UGC. El Centro solo los lee: no cambia ni borra nada.'}</p>
    </>
  );
}
