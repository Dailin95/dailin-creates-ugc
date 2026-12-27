import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ContractsIn } from '../components/ContractsIn';
import { PayLink } from '../components/PayLink';
import { contractUrl, CTYPE, CTYPE_SHORT, CTYPES, typeOf, type ContractType } from '../lib/contracts';
import { fmtDate, readData, STATUS_ES, type Doc } from '../lib/docs';
import { pay } from '../lib/pay';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { createDoc } from './Documents';
import './docs.css';
import './emailstudio.css';

/** Contratos: las cuatro plantillas y los que ya creaste, con envío por correo o link. */
export function Contratos() {
  const toast = useToast();
  const nav = useNavigate();
  const [rows, setRows] = useState<Doc[] | null>(null);
  const [old, setOld] = useState(0);
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [d, o] = await Promise.all([
      supabase.from('documents').select('*').eq('kind', 'contract').order('created_at', { ascending: false }),
      supabase.from('contracts').select('id', { count: 'exact', head: true })
    ]);
    if (d.error) return toast(d.error.message, 'error');
    setRows(((d.data ?? []) as Doc[]).map((r) => ({ ...r, data: readData(r.data) })));
    setOld(o.count ?? 0);
  }, [toast]);
  useEffect(() => void load(), [load]);

  async function use(t: ContractType) {
    setBusy(t);
    try {
      nav(`/centro/documentos/${await createDoc('contract', { ctype: t })}`);
    } catch (e) {
      toast((e as Error).message, 'error');
      setBusy('');
    }
  }
  async function send(d: Doc, action: 'contract-send' | 'contract-link') {
    const who = d.data.client.company || d.data.client.name || 'tu cliente';
    if (!window.confirm(action === 'contract-send' ? `¿Enviar el contrato ${d.number} a ${d.data.client.email || '(falta el correo)'}? Al enviarlo, firmas tú.` : `¿Crear el link del contrato ${d.number} para ${who}? Al crearlo, firmas tú.`)) return;
    setBusy(d.id);
    try {
      const r = await pay(action, d.id);
      toast(action === 'contract-send' ? `Contrato enviado a ${r.to}` : 'Link listo para compartir');
      setOpen(d.id);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
    setBusy('');
    await load();
  }

  return (
    <div className="docs">
      <h1 className="h1">Contratos</h1>
      <ContractsIn />

      <h2 className="pay-h">Manda uno tuyo</h2>
      <p className="lead">Elige uno, llena los datos y envíalo. Tu cliente lo lee y lo firma desde su teléfono.</p>
      <div className="ct-grid">
        {CTYPES.map((t) => (
          <div key={t} className="card ct">
            <h2>{CTYPE_SHORT[t]}</h2>
            <p className="muted">{CTYPE[t].hint}</p>
            <div className="doc-actions">
              <button className="btn pink small" disabled={Boolean(busy)} onClick={() => void use(t)}>{busy === t ? 'Creando…' : 'Usar'}</button>
              <Link className="btn ghost small" to={`/centro/contratos/plantilla/${t}`}>Editar plantilla</Link>
            </div>
          </div>
        ))}
      </div>
      <Link className="card doc-mails" to="/centro/cobros/correos?c=contract"><b>Correo del contrato</b><span className="muted">Edita el mensaje que acompaña el link y el que sale cuando firman</span></Link>

      <h2 className="pay-h">Los que mandas tú</h2>
      {rows?.length === 0 && <div className="empty">Aquí verás a quién le enviaste contrato y quién ya firmó.</div>}
      <div className="list">
        {(rows ?? []).map((r) => (
          <div key={r.id} className="card">
            <div className="doc-row">
              <div>
                <b>{r.data.client.company || r.data.client.name || 'Sin cliente'}</b> <span className={`chip st-${r.status}`}>{r.status === 'sent' ? 'Esperando firma' : STATUS_ES[r.status]}</span>
                <div className="muted">{r.number} · {CTYPE_SHORT[typeOf(r.data)]}</div>
                <div className="muted">{r.signature ? `Firmado por ${r.signature.name} el ${new Date(r.signature.at).toLocaleDateString('es', { day: 'numeric', month: 'long' })}` : r.emailed_at ? `Correo enviado el ${new Date(r.emailed_at).toLocaleDateString('es', { day: 'numeric', month: 'long' })}` : `Creado el ${fmtDate(r.issued_on, 'es')}`}</div>
              </div>
            </div>
            <div className="doc-actions">
              <Link className="btn ghost small" to={`/centro/documentos/${r.id}`}>{r.status === 'signed' ? 'Ver' : 'Editar'}</Link>
              {r.status !== 'signed' && r.status !== 'void' && <button className="btn dark small" disabled={Boolean(busy)} onClick={() => void send(r, 'contract-send')}>{busy === r.id ? 'Enviando…' : r.emailed_at ? 'Reenviar' : 'Enviar por correo'}</button>}
              {r.status !== 'signed' && !r.share_token && <button className="btn ghost small" disabled={Boolean(busy)} onClick={() => void send(r, 'contract-link')}>Crear link</button>}
              {r.share_token && ['sent', 'signed'].includes(r.status) && <button className="btn ghost small" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>Link</button>}
            </div>
            {open === r.id && r.share_token && ['sent', 'signed'].includes(r.status) && <PayLink url={contractUrl(r.share_token)} label={`Contrato ${r.number}`} />}
          </div>
        ))}
      </div>
      {old > 0 && <p style={{ marginTop: 18 }}><Link className="muted" to="/centro/contratos/registro">Ver tu registro anterior de contratos ({old})</Link></p>}
    </div>
  );
}
