import { SALE } from '../lib/edicion';
import { useEffect, useState } from 'react';
import { disablePush, enablePush, pushState, testPush, type PushState } from '../lib/push';
import { useToast } from '../lib/toast';

/** Activar / probar / apagar notificaciones push en este dispositivo. */
export function PushCard({ compact = false }: { compact?: boolean }) {
  const toast = useToast();
  const [st, setSt] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void pushState().then(setSt);
  }, []);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast(ok);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setSt(await pushState());
    setBusy(false);
  }

  if (!st || (compact && st === 'on')) return null;
  const text: Record<PushState, string> = {
    'needs-install': 'Para recibir avisos en el iPhone o iPad, primero instala la app: Safari → Compartir → "Añadir a pantalla de inicio". Ábrela desde el ícono y vuelve aquí.',
    unsupported: 'Este navegador no admite notificaciones push.',
    denied: 'Las notificaciones están bloqueadas. Actívalas en Ajustes del iPhone/iPad → Notificaciones → ' + (SALE ? 'Mi Centro.' : 'Dailin Creates.'),
    off: 'Recibe un aviso cuando una marca te escriba desde el portafolio, y cada mañana a las 8: ideas nuevas del agente y entregas o fechas que se acercan.',
    on: 'Activas en este dispositivo. Te aviso al instante cuando llegue una solicitud, y cada mañana a las 8 con ideas nuevas y pendientes cercanos.'
  };

  return (
    <div className="card form">
      <h2>Notificaciones push</h2>
      <p className="muted">{text[st]}</p>
      <div className="actions" style={{ flexWrap: 'wrap' }}>
        {st === 'off' && <button className="btn pink small" disabled={busy} onClick={() => void run(enablePush, 'Notificaciones activadas')}>Activar en este dispositivo</button>}
        {st === 'on' && (
          <>
            <button className="btn dark small" disabled={busy} onClick={() => void run(async () => { const r = await testPush(); if (!r.sent) throw new Error('No llegó a ningún dispositivo. Desactiva y vuelve a activar.'); }, 'Prueba enviada')}>Enviar prueba</button>
            <button className="btn ghost small" disabled={busy} onClick={() => void run(disablePush, 'Notificaciones apagadas en este dispositivo')}>Apagar</button>
          </>
        )}
      </div>
    </div>
  );
}
