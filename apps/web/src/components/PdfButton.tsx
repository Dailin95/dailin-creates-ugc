import { useState, type ChangeEvent } from 'react';
import { useToast } from '../lib/toast';
import { pdfText } from '../lib/pdftext';

/** «Subir PDF»: el contrato se lee en el dispositivo y su texto queda en el cuadro. */
export function PdfButton({ onText }: { onText: (t: string) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      const t = await pdfText(f);
      if (t.replace(/\s/g, '').length < 80) toast('Ese PDF es una foto y no trae texto. Mándaselo a Claude y te lo lee.', 'error');
      else { onText(t); toast('Listo, ya saqué el texto del PDF.'); }
    } catch {
      toast('No pude abrir ese PDF. Si tiene contraseña, quítasela y prueba otra vez.', 'error');
    }
    setBusy(false);
  }
  return <label className="btn ghost small of-pdf">{busy ? 'Leyendo el PDF…' : 'Subir PDF'}<input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={(e) => void pick(e)} /></label>;
}
