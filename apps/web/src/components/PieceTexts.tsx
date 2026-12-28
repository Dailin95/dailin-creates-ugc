import { portfolioLink } from '../lib/share';
import { me, sign } from '../lib/yo';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { TEXTS, buildTexts, type TextKey, type Texts } from '../lib/texts';
import type { Pieces, Source } from '../lib/repurpose';

/** Blog, correo y posts escritos del mismo video. Lo que cambias se guarda con el post. */
export function PieceTexts({ src, pieces, onChange }: { src: Source; pieces: Pieces; onChange: (t: Texts) => void }) {
  const toast = useToast();
  const nav = useNavigate();
  const [k, setK] = useState<TextKey>('blog');
  const [busy, setBusy] = useState(false);
  const made = useMemo(() => buildTexts(src, pieces.captions), [src, pieces.captions]);
  const mine = pieces.texts ?? {};
  const text = mine[k] ?? made[k];
  const words = text.split(/\s+/).filter(Boolean).length;
  const cur = TEXTS.find((t) => t.key === k)!;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast('Texto copiado.');
    } catch {
      toast('No pude copiar. Mantén presionado el texto para copiarlo.');
    }
  }
  function undo() {
    const next = { ...mine };
    delete next[k];
    onChange(next);
  }
  async function toMail() {
    setBusy(true);
    const [subject, ...rest] = text.split('\n');
    const site = portfolioLink();
    const { data, error } = await supabase.from('email_drafts').insert({
      status: 'draft', language: 'es', from_name: me().brand, subject: subject.trim(), greeting: 'Hola:', body: rest.join('\n').trim().replace(/^Hola:\s*/, '').replace(new RegExp(`\\n\\n${me().first}$`), ''), cta_text: '', signature: sign(),
      design: { heroWidth: 100, heroAlign: 'left', radius: 12, accent: '#33452F', bg: '#F9F7F2', portfolioUrl: site, instagram: '', tiktok: '', showSocials: false, extras: [] }
    }).select('id').single();
    setBusy(false);
    if (error) return toast(error.message, 'error');
    nav(`/centro/email?d=${(data as { id: string }).id}`);
  }
  async function askMaya() {
    setBusy(true);
    const { error } = await supabase.from('agent_packages').insert({ title: `Maya: escribe un blog más largo de «${src.title || src.hook}»`.slice(0, 200), status: 'requested' });
    setBusy(false);
    toast(error ? 'No pude dejar el pedido. Prueba otra vez.' : 'Pedido listo. Lo verás en Tu equipo.', error ? 'error' : undefined);
  }
  return (
    <div className="card pt" style={{ padding: 14 }}>
      <h2>7 · Textos del mismo video</h2>
      <p className="muted" style={{ marginTop: 0 }}>Salen de tu guion, tu carrusel y tus captions, con tus palabras.</p>
      <div className="actions" role="group" aria-label="Tipo de texto" style={{ flexWrap: 'wrap' }}>
        {TEXTS.map((t) => <button key={t.key} type="button" className={`btn small ${k === t.key ? 'dark' : 'ghost'}`} aria-pressed={k === t.key} onClick={() => setK(t.key)}>{t.label}</button>)}
      </div>
      <label style={{ display: 'block', marginTop: 12 }}>
        {cur.label} <span className="muted">· {words} palabras. {cur.hint}</span>
        <textarea rows={k === 'blog' ? 14 : 9} value={text} onChange={(e) => onChange({ ...mine, [k]: e.target.value })} style={{ width: '100%', fontSize: 16, lineHeight: 1.5 }} />
      </label>
      <div className="actions" style={{ flexWrap: 'wrap', marginTop: 10 }}>
        <button type="button" className="btn pink small" onClick={() => void copy()}>Copiar</button>
        {k === 'correo' && <button type="button" className="btn dark small" disabled={busy} onClick={() => void toMail()}>Pasar a Correos</button>}
        {k === 'blog' && <button type="button" className="btn dark small" disabled={busy} onClick={() => void askMaya()}>Pedirle a Maya uno más largo</button>}
        {mine[k] !== undefined && <button type="button" className="btn ghost small" onClick={undo}>Volver al original</button>}
      </div>
    </div>
  );
}
