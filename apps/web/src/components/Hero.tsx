import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import './hero.css';

type Item = { id: string; title: string; kind: string; starts_at: string; done: boolean };
type Stats = { scripts: number; brands: number; sent: number; replied: number; published: boolean };

const KIND: Record<string, string> = { shoot: 'Grabar', edit: 'Editar', post: 'Publicar', deadline: 'Fecha límite', follow_up: 'Seguimiento', other: 'Pendiente' };
const CHEERS = ['¡Eso es! Una menos.', '¡Victoria! Sigue así.', '¡Hecho! Se nota el avance.', '¡Bien, Dailin! Otra lista.', '¡Eso sí es constancia!'];

type Sticker = { key: string; icon: string; name: string; need: string; ok: boolean; tone: string };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const weekStart = (d: Date) => {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
};
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' });
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'short' });

function Confetti({ burst }: { burst: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => ({
        i,
        left: 8 + ((i * 29) % 84),
        dx: ((i * 53) % 160) - 80,
        delay: (i % 7) * 40,
        c: ['#FF3E8A', '#F6D66B', '#B7C77A', '#B9C8F0', '#14110E'][i % 5],
        r: (i * 47) % 360
      })),
    []
  );
  if (!burst) return null;
  return (
    <div className="hero-confetti" key={burst} aria-hidden="true">
      {bits.map((b) => (
        <i key={b.i} style={{ left: `${b.left}%`, background: b.c, animationDelay: `${b.delay}ms`, ['--dx' as string]: `${b.dx}px`, ['--r' as string]: `${b.r}deg` }} />
      ))}
    </div>
  );
}

export function Hero() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [burst, setBurst] = useState(0);
  const [cheer, setCheer] = useState('');
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const [cal, sc, br, em, po] = await Promise.all([
      supabase.from('calendar_items').select('id,title,kind,starts_at,done').order('starts_at'),
      supabase.from('scripts').select('id', { count: 'exact', head: true }),
      supabase.from('brands').select('id', { count: 'exact', head: true }),
      supabase.from('email_drafts').select('status'),
      supabase.from('portfolio_settings').select('is_published').limit(1)
    ]);
    setItems((cal.data as Item[] | null) ?? []);
    const st = ((em.data as { status: string }[] | null) ?? []).map((r) => r.status);
    setStats({
      scripts: sc.count ?? 0,
      brands: br.count ?? 0,
      sent: st.filter((s) => ['sent', 'delivered', 'opened', 'replied'].includes(s)).length,
      replied: st.filter((s) => s === 'replied').length,
      published: Boolean((po.data as { is_published: boolean }[] | null)?.[0]?.is_published)
    });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const now = new Date();
  const today = items?.filter((i) => dayKey(new Date(i.starts_at)) === dayKey(now)) ?? [];
  const todayOpen = today.filter((i) => !i.done);
  const upcoming = items?.find((i) => !i.done && new Date(i.starts_at) > now && dayKey(new Date(i.starts_at)) !== dayKey(now));
  const ws = weekStart(now);
  const we = new Date(ws);
  we.setDate(we.getDate() + 7);
  const week = items?.filter((i) => new Date(i.starts_at) >= ws && new Date(i.starts_at) < we) ?? [];
  const weekDone = week.filter((i) => i.done).length;
  const pct = week.length ? Math.round((weekDone / week.length) * 100) : 0;
  const doneShoot = items?.filter((i) => i.done && i.kind === 'shoot').length ?? 0;
  const doneEdit = items?.filter((i) => i.done && i.kind === 'edit').length ?? 0;
  const doneAll = items?.filter((i) => i.done).length ?? 0;

  const stickers: Sticker[] = stats
    ? [
        { key: 'g1', icon: '✍️', name: 'Primer guion', need: 'Escribe tu primer guion', ok: stats.scripts >= 1, tone: 'butter' },
        { key: 'g10', icon: '📚', name: '10 guiones', need: `Te faltan ${Math.max(0, 10 - stats.scripts)} guiones`, ok: stats.scripts >= 10, tone: 'sky' },
        { key: 's1', icon: '🎬', name: 'Primera grabación', need: 'Marca una grabación como hecha', ok: doneShoot >= 1, tone: 'pink' },
        { key: 's3', icon: '🔥', name: '3 grabaciones', need: `Te faltan ${Math.max(0, 3 - doneShoot)} grabaciones`, ok: doneShoot >= 3, tone: 'sage' },
        { key: 'e1', icon: '✂️', name: 'Primera edición', need: 'Marca una edición como hecha', ok: doneEdit >= 1, tone: 'butter' },
        { key: 'b1', icon: '🏷️', name: 'Primera marca', need: 'Agrega una marca a tu CRM', ok: stats.brands >= 1, tone: 'sky' },
        { key: 'm1', icon: '💌', name: 'Primer correo enviado', need: 'Envía tu primer correo aprobado', ok: stats.sent >= 1, tone: 'pink' },
        { key: 'r1', icon: '🎉', name: 'Una marca respondió', need: 'Marca un correo como respondido', ok: stats.replied >= 1, tone: 'sage' },
        { key: 'p1', icon: '🌐', name: 'Portafolio al aire', need: 'Publica tu portafolio', ok: stats.published, tone: 'butter' }
      ]
    : [];
  const earned = stickers.filter((s) => s.ok).length;

  async function finish(it: Item) {
    if (busy) return;
    setBusy(it.id);
    const { error } = await supabase.from('calendar_items').update({ done: true }).eq('id', it.id);
    setBusy('');
    if (error) return;
    setItems((p) => (p ?? []).map((x) => (x.id === it.id ? { ...x, done: true } : x)));
    setCheer(CHEERS[Math.floor(Math.random() * CHEERS.length)]);
    setBurst((b) => b + 1);
    window.setTimeout(() => setCheer(''), 3500);
  }

  const R = 44;
  const C = 2 * Math.PI * R;

  return (
    <section className="hero" aria-label="Tu día">
      <Confetti burst={burst} />
      {cheer && <div className="hero-cheer" role="status">{cheer}</div>}

      <div className="hero-top">
        <div className="hero-ring" aria-label={`Semana: ${weekDone} de ${week.length} hechas`}>
          <svg viewBox="0 0 100 100" width="104" height="104" role="img">
            <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(243,235,221,.18)" strokeWidth="9" />
            <circle cx="50" cy="50" r={R} fill="none" stroke="#FF3E8A" strokeWidth="9" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform="rotate(-90 50 50)" className="hero-arc" />
          </svg>
          <b>{items ? `${pct}%` : '…'}</b>
        </div>
        <div className="hero-today">
          <small>{now.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</small>
          {!items && <h2>Un momento…</h2>}
          {items && todayOpen.length > 0 && <h2>Hoy toca: {todayOpen.length === 1 ? todayOpen[0].title.replace(/^Grabar: /, '') : `${todayOpen.length} cosas`}</h2>}
          {items && todayOpen.length === 0 && today.length > 0 && <h2>¡Hoy ya terminaste todo! 🎉</h2>}
          {items && today.length === 0 && <h2>{upcoming ? 'Hoy no tienes nada agendado.' : 'Todavía no hay nada agendado.'}</h2>}
          {items && today.length === 0 && upcoming && <p>Lo siguiente es el {fmtDay(upcoming.starts_at)}: {upcoming.title}</p>}
          {items && week.length > 0 && <p>Esta semana: {weekDone} de {week.length} hechas.</p>}
        </div>
      </div>

      {todayOpen.length > 0 && (
        <ul className="hero-list">
          {todayOpen.map((it) => (
            <li key={it.id}>
              <button type="button" className="hero-check" disabled={busy === it.id} onClick={() => void finish(it)} aria-label={`Marcar como hecho: ${it.title}`}>
                <span />
              </button>
              <div>
                <b>{it.title}</b>
                <small>{KIND[it.kind] ?? 'Pendiente'} · {fmtTime(it.starts_at)}</small>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="hero-go">
        <Link to="/centro/teleprompter" className="btn pink">Abrir teleprompter</Link>
        <Link to="/centro/grabar" className="btn ghost light">Grabar</Link>
        <Link to="/centro/calendario" className="btn ghost light">Calendario</Link>
      </div>

      {stats && (
        <>
          <div className="hero-wins">
            <div><b>{stats.scripts}</b><small>guiones</small></div>
            <div><b>{doneAll}</b><small>tareas hechas</small></div>
            <div><b>{stats.sent}</b><small>correos enviados</small></div>
            <div><b>{stats.brands}</b><small>marcas</small></div>
          </div>

          <button type="button" className="hero-stk-head" onClick={() => setOpen(!open)} aria-expanded={open}>
            <span>Tus stickers · {earned} de {stickers.length}</span>
            <i>{open ? 'Ocultar' : 'Ver'}</i>
          </button>
          <div className={`hero-stk${open ? ' open' : ''}`}>
            {(open ? stickers : stickers.filter((s) => s.ok)).map((s) => (
              <div key={s.key} className={`hero-s ${s.ok ? `on ${s.tone}` : 'off'}`}>
                <span>{s.icon}</span>
                <b>{s.name}</b>
                {!s.ok && <small>{s.need}</small>}
              </div>
            ))}
            {!open && earned === 0 && <p className="hero-empty">Aún no tienes stickers. El primero llega con tu primer guion, grabación o marca.</p>}
          </div>
        </>
      )}
    </section>
  );
}
