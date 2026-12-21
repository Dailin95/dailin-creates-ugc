import { useToast } from '../lib/toast';

/** Link de pago listo para WhatsApp, DM o mensaje. */
export function PayLink({ url, label }: { url: string; label: string }) {
  const toast = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copiado');
    } catch {
      toast('No se pudo copiar. Mantén presionado el link para copiarlo.', 'error');
    }
  }
  return (
    <div className="pay-link">
      <a href={url} target="_blank" rel="noreferrer">{url}</a>
      <button type="button" className="btn ghost small" onClick={() => void copy()}>Copiar link</button>
      {'share' in navigator && <button type="button" className="btn ghost small" onClick={() => void navigator.share({ title: label, url }).catch(() => undefined)}>Compartir</button>}
    </div>
  );
}
