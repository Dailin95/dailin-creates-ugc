import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { loadBusiness, logoUrl, saveBusiness, type Business } from '../lib/docs';
import { solidLogo, solidPath, uploadLogo } from '../lib/logo';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';

/** PNG de máximo 900 px: así cualquier foto o logo del teléfono se ve en Gmail, Outlook y Apple Mail. */
export async function toPng(f: File, max = 900, type = 'image/png'): Promise<Blob> {
  const src = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const w = img.naturalWidth || 900, h = img.naturalHeight || 900;
    const k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d')!;
    // El JPG no guarda transparencia: sin este blanco, el fondo de un logo sale negro.
    if (type === 'image/jpeg') {
      g.fillStyle = '#FFFFFF';
      g.fillRect(0, 0, c.width, c.height);
    }
    g.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('vacío'))), type, 0.86));
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** Logo y formas de pago de las facturas. Se guardan solos y valen para todos los documentos. */
export function InvoiceBrand({ biz, onChange, payment = true }: { biz: Business; onChange: (b: Partial<Business>) => void; payment?: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [emailLogo, setEmailLogo] = useState('');

  // El logo que ya subió en Email Studio, para no pedirlo otra vez.
  useEffect(() => {
    void supabase.from('email_drafts').select('design').order('updated_at', { ascending: false }).limit(30).then(({ data }) => {
      const hit = ((data ?? []) as { design: { logo?: string } | null }[]).find((r) => r.design?.logo);
      if (hit?.design?.logo) setEmailLogo(hit.design.logo);
    });
  }, []);

  /** Guarda solo lo que cambió, sobre lo último que hay en el servidor. */
  async function save(p: Partial<Business>, msg?: string) {
    onChange(p);
    const err = await saveBusiness({ ...(await loadBusiness()), ...p });
    if (err) toast(err, 'error');
    else if (msg) toast(msg);
  }

  // Un logo de fondo transparente no se ve en correos con modo oscuro: se le pone su fondo una sola vez.
  const checked = useRef('');
  useEffect(() => {
    const now = biz.logo;
    if (!now || checked.current === now) return;
    checked.current = now;
    void solidPath(now).then((path) => {
      if (path === now) return;
      checked.current = path;
      return save({ logo: path });
    }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biz.logo]);

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      const png = await solidLogo(f).then((b) => b ?? toPng(f)).catch(() => { throw new Error('No pude leer esa imagen. Prueba con un PNG o JPG.'); });
      await save({ logo: await uploadLogo(png) }, 'Logo guardado');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
    setBusy(false);
  }

  return (
    <div className="inv-brand">
      <h3>Tu logo</h3>
      {biz.logo ? <div className="inv-logo"><img src={logoUrl(biz.logo)} alt="Tu logo" style={{ width: biz.logoWidth }} /></div> : <p className="muted">Sale arriba en tus facturas, cotizaciones, contratos y en el correo.</p>}
      <div className="doc-actions">
        <label className="btn dark small">{busy ? 'Subiendo…' : biz.logo ? 'Cambiar logo' : 'Subir mi logo'}<input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => void upload(e)} /></label>
        {!biz.logo && emailLogo && <button type="button" className="btn ghost small" onClick={() => void save({ logo: emailLogo }, 'Logo guardado')}>Usar el de Email Studio</button>}
        {biz.logo && <button type="button" className="btn ghost small" onClick={() => void save({ logo: '' }, 'Logo quitado')}>Quitar</button>}
      </div>
      {biz.logo && (
        <label>Tamaño del logo
          <input type="range" min={60} max={280} step={10} value={biz.logoWidth} onChange={(e) => onChange({ logoWidth: Number(e.target.value) })} onPointerUp={(e) => void save({ logoWidth: Number(e.currentTarget.value) })} onKeyUp={(e) => void save({ logoWidth: Number(e.currentTarget.value) })} />
        </label>
      )}
      {payment && <label>Formas de pago (Zelle, PayPal…)<textarea rows={2} value={biz.payment} placeholder={'Zelle: …\nPayPal: …'} onChange={(e) => onChange({ payment: e.target.value })} onBlur={(e) => void save({ payment: e.target.value })} /></label>}
    </div>
  );
}
