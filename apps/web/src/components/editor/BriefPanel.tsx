import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../lib/toast';

type Does = Record<string, string>;
/** El pedido de edición ya lleno, para darle el video a Claude, y las correcciones que se quedan como regla. */
export function BriefPanel({ lines, does, disabled, onDoes, make }: { lines: { at: number; text: string }[]; does: Does; disabled: boolean; onDoes: (d: Does) => void; make: (rules: string[]) => string }) {
  const toast = useToast();
  const [rules, setRules] = useState<{ id: string; body: string }[]>([]);
  const [rule, setRule] = useState('');
  const load = () => supabase.from('brand_notes').select('id,body').eq('section', 'edicion').order('created_at').then(({ data }) => setRules((data ?? []) as { id: string; body: string }[]));
  useEffect(() => void load(), []);
  async function keep() {
    const body = rule.trim();
    if (!body) return;
    const { error } = await supabase.from('brand_notes').insert({ section: 'edicion', body });
    if (error) return toast('No se pudo guardar la regla', 'error');
    setRule('');
    toast('Guardada para tus próximos videos');
    await load();
  }
  const text = make(rules.map((r) => r.body));
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copiado. Pégalo en Claude junto con tu video.');
    } catch {
      toast('No pude copiar. Mantén presionado el texto para copiarlo.', 'error');
    }
  }
  return (
    <>
      <div className="card form">
        <h2>Pedido para Claude</h2>
        <p className="muted">Ya lleva la duración, el tamaño, tus colores, tus letras, lo que no se tapa y la parte emocional. Escribe qué pasa en las frases que quieras y cópialo.</p>
        {lines.length > 0 && (
          <details>
            <summary>Qué pasa en cada frase</summary>
            {lines.map((l, i) => (
              <label key={`${i}${l.text}`}>
                {l.text}
                <input value={does[l.text] ?? ''} maxLength={160} disabled={disabled} placeholder="Ejemplo: el número cae en mi mano" onChange={(e) => onDoes({ ...does, [l.text]: e.target.value })} />
              </label>
            ))}
          </details>
        )}
        <details>
          <summary>Ver el pedido</summary>
          <pre className="brief">{text}</pre>
        </details>
        <button type="button" className="btn pink small" onClick={() => void copy()}>Copiar mi pedido</button>
      </div>
      <div className="card form">
        <h2>Guardar como regla</h2>
        <p className="muted">Lo que corrijas aquí entra en tus próximos pedidos y lo lee tu equipo. Está en Mi cerebro, en «Mi estilo de edición».</p>
        <label>
          Tu corrección
          <input value={rule} maxLength={240} disabled={disabled} placeholder="Ejemplo: los títulos entran más lento" onChange={(e) => setRule(e.target.value)} />
        </label>
        <button type="button" className="btn dark small" disabled={disabled || !rule.trim()} onClick={() => void keep()}>Guardar regla</button>
        {rules.length > 0 && <ul className="brief-rules">{rules.map((r) => <li key={r.id}>{r.body}</li>)}</ul>}
      </div>
    </>
  );
}
