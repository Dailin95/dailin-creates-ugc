import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { PushCard } from '../components/PushCard';

type Inq = {
  id: string; name: string; email: string; brand: string | null; website: string | null; kind: string | null;
  budget: string | null; timeline: string | null; message: string; status: string; opportunity_id: string | null; auto_reply_at: string | null; created_at: string;
};
const LABEL: Record<string, string> = { nueva: 'Nueva', vista: 'Vista', respondida: 'Respondida', convertida: 'En oportunidades', archivada: 'Archivada' };
const FILTERS = [['activas', 'Activas'], ['todas', 'Todas'], ['archivada', 'Archivadas']] as const;

const when = (iso: string) => new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const link = (w: string) => (/^https?:\/\//i.test(w) ? w : w.startsWith('@') ? `https://instagram.com/${w.slice(1)}` : `https://${w}`);

export function Solicitudes() {
  const toast = useToast();
  const [rows, setRows] = useState<Inq[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('activas');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('inquiries').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) toast(error.message, 'error');
    else setRows((data ?? []) as Inq[]);
    setLoaded(true);
  }, [toast]);

  useEffect(() => {
    void load();
    // En vivo: si llega una solicitud con la pantalla abierta, aparece sola.
    const ch = supabase.channel('inquiries').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'inquiries' }, () => void load()).subscribe();
    return () => void supabase.removeChannel(ch);
  }, [load]);

  async function set(r: Inq, patch: Partial<Inq>) {
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from('inquiries').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', r.id);
    if (error) toast(error.message, 'error');
  }

  function toggle(r: Inq) {
    setOpen((o) => (o === r.id ? null : r.id));
    if (r.status === 'nueva') void set(r, { status: 'vista' });
  }

  function reply(r: Inq) {
    const subject = `Re: ${r.kind ?? 'Colaboración'}${r.brand ? ' · ' + r.brand : ''}`;
    const body = `Hola ${r.name.split(' ')[0]},\n\n¡Gracias por escribirme!\n\n\n—\nTu mensaje:\n${r.message}`;
    window.location.href = `mailto:${r.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    if (r.status === 'nueva' || r.status === 'vista') void set(r, { status: 'respondida' });
  }

  async function convert(r: Inq) {
    let brandId: string | null = null;
    if (r.brand) {
      const { data: found } = await supabase.from('brands').select('id').ilike('name', r.brand).limit(1).maybeSingle();
      brandId = (found as { id: string } | null)?.id ?? null;
      if (!brandId) {
        const { data: made, error } = await supabase.from('brands').insert({ name: r.brand, website: r.website, stage: 'prospect', notes: `Llegó por el formulario del portafolio. Contacto: ${r.name} <${r.email}>` }).select('id').single();
        if (error) return toast(error.message, 'error');
        brandId = (made as { id: string }).id;
      }
    }
    const notes = [`Contacto: ${r.name} <${r.email}>`, r.kind ? `Tipo: ${r.kind}` : '', r.budget ? `Presupuesto: ${r.budget}` : '', r.timeline ? `Plazo: ${r.timeline}` : ''].filter(Boolean).join('\n') + `\n\n${r.message}`;
    const { data: opp, error } = await supabase
      .from('opportunities')
      .insert({ title: `${r.brand ?? r.name} · ${r.kind ?? 'Solicitud'}`, source: 'Portafolio (formulario)', url: r.website ? link(r.website) : null, status: 'replied', brand_id: brandId, notes })
      .select('id')
      .single();
    if (error) return toast(error.message, 'error');
    await set(r, { status: 'convertida', opportunity_id: (opp as { id: string }).id });
    toast(r.brand ? 'Marca y oportunidad creadas' : 'Oportunidad creada');
  }

  async function remove(r: Inq) {
    if (!window.confirm(`¿Borrar la solicitud de ${r.name}? No se puede deshacer.`)) return;
    const { error } = await supabase.from('inquiries').delete().eq('id', r.id);
    if (error) return toast(error.message, 'error');
    setRows((rs) => rs.filter((x) => x.id !== r.id));
  }

  const shown = rows.filter((r) => (filter === 'todas' ? true : filter === 'archivada' ? r.status === 'archivada' : r.status !== 'archivada'));
  const nuevas = rows.filter((r) => r.status === 'nueva').length;

  return (
    <div>
      <h1 className="h1">Solicitudes</h1>
      <p className="lead">Lo que las marcas te envían desde el formulario del portafolio. Cada solicitud llega sola, te avisa con una notificación, recibe una respuesta automática de agradecimiento y pasa sola a Oportunidades.</p>
      <PushCard compact />

      <div className="actions" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        {FILTERS.map(([k, l]) => (
          <button key={k} className={`btn small ${filter === k ? 'dark' : 'ghost'}`} onClick={() => setFilter(k)}>
            {l}{k === 'activas' && nuevas > 0 ? ` · ${nuevas} nueva${nuevas > 1 ? 's' : ''}` : ''}
          </button>
        ))}
      </div>

      {loaded && shown.length === 0 && <div className="empty">Todavía no hay solicitudes aquí. Cuando una marca llene el formulario de tu portafolio, aparecerá en esta lista.</div>}

      {shown.map((r) => (
        <div key={r.id} className="card" style={{ padding: 14, borderLeft: r.status === 'nueva' ? '4px solid var(--pink, #FF4FA3)' : undefined }}>
          <button type="button" onClick={() => toggle(r)} style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }} aria-expanded={open === r.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <b>{r.brand ? `${r.brand} · ${r.name}` : r.name}</b>
              <span className="muted">{LABEL[r.status] ?? r.status} · {when(r.created_at)}</span>
            </div>
            <p className="muted" style={{ margin: '4px 0 0' }}>{[r.kind, r.budget, r.timeline].filter(Boolean).join(' · ') || r.message.slice(0, 90)}</p>
          </button>
          {open === r.id && (
            <div style={{ marginTop: 10 }}>
              <p style={{ whiteSpace: 'pre-wrap' }}>{r.message}</p>
              <p className="muted">{r.auto_reply_at ? `Respuesta automática enviada el ${when(r.auto_reply_at)}.` : 'Sin respuesta automática.'}</p>
              <p className="muted">
                <a href={`mailto:${r.email}`}>{r.email}</a>
                {r.website && <> · <a href={link(r.website)} target="_blank" rel="noreferrer">{r.website}</a></>}
              </p>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button className="btn pink small" onClick={() => reply(r)}>Responder</button>
                {!r.opportunity_id && <button className="btn dark small" onClick={() => void convert(r)}>Pasar a oportunidades</button>}
                {r.opportunity_id && <Link className="btn dark small" to={`/centro/documentos?nuevo=quote&opp=${r.opportunity_id}`}>Cotizar</Link>}
                {r.opportunity_id && <Link className="btn ghost small" to={`/centro/ofertas?o=${r.opportunity_id}`}>Ver la oferta</Link>}
                {r.status !== 'archivada'
                  ? <button className="btn ghost small" onClick={() => void set(r, { status: 'archivada' })}>Archivar</button>
                  : <button className="btn ghost small" onClick={() => void set(r, { status: 'vista' })}>Desarchivar</button>}
                <button className="btn ghost small" onClick={() => void remove(r)}>Borrar</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
