import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type Win = { icon: string; name: string; need: string; ok: boolean; tone: string };

/** Tus logros: una línea que se abre. Todo sale de lo que ya hiciste. */
export function Wins({ rev }: { rev: number }) {
  const [wins, setWins] = useState<Win[] | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      const n = (q: { count: number | null }) => q.count ?? 0;
      const head = { count: 'exact' as const, head: true };
      const [sc, br, sent, rep, shoot, edit, po] = await Promise.all([
        supabase.from('scripts').select('id', head),
        supabase.from('brands').select('id', head),
        supabase.from('email_drafts').select('id', head).in('status', ['sent', 'delivered', 'opened', 'replied']),
        supabase.from('email_drafts').select('id', head).eq('status', 'replied'),
        supabase.from('calendar_items').select('id', head).eq('kind', 'shoot').eq('done', true),
        supabase.from('calendar_items').select('id', head).eq('kind', 'edit').eq('done', true),
        supabase.from('portfolio_settings').select('id', head).eq('is_published', true)
      ]);
      if (!live || [sc, br, sent, rep, shoot, edit, po].some((x) => x.error)) return;
      const s = n(sc);
      const g = n(shoot);
      setWins([
        { icon: '✍️', name: 'Primer guion', need: 'Escribe tu primer guion', ok: s >= 1, tone: 'butter' },
        { icon: '📚', name: '10 guiones', need: `Te faltan ${Math.max(0, 10 - s)}`, ok: s >= 10, tone: 'sky' },
        { icon: '🎬', name: 'Primera grabación', need: 'Marca una grabación como hecha', ok: g >= 1, tone: 'pink' },
        { icon: '🔥', name: '3 grabaciones', need: `Te faltan ${Math.max(0, 3 - g)}`, ok: g >= 3, tone: 'sage' },
        { icon: '✂️', name: 'Primera edición', need: 'Marca una edición como hecha', ok: n(edit) >= 1, tone: 'butter' },
        { icon: '🏷️', name: 'Primera marca', need: 'Agrega una marca', ok: n(br) >= 1, tone: 'sky' },
        { icon: '💌', name: 'Primer correo', need: 'Envía tu primer correo', ok: n(sent) >= 1, tone: 'pink' },
        { icon: '🎉', name: 'Una marca respondió', need: 'Marca un correo como respondido', ok: n(rep) >= 1, tone: 'sage' },
        { icon: '🌐', name: 'Portafolio al aire', need: 'Publica tu portafolio', ok: n(po) >= 1, tone: 'butter' }
      ]);
    })();
    return () => {
      live = false;
    };
  }, [rev]);
  if (!wins) return null;
  return (
    <details className="card wins">
      <summary>Tus logros <small>{wins.filter((w) => w.ok).length} de {wins.length}</small></summary>
      <div>
        {wins.map((w) => (
          <p key={w.name} className={w.ok ? `on ${w.tone}` : ''}>
            <span aria-hidden="true">{w.icon}</span>
            <b>{w.name}</b>
            {!w.ok && <small>{w.need}</small>}
          </p>
        ))}
      </div>
    </details>
  );
}
