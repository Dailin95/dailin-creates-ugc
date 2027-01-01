import { useState, type CSSProperties } from 'react';
import '../pages/visitas.css';

const day = (d: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Date(`${d}T12:00:00`).toLocaleDateString('es', o);

/** Barras por día. Tocar un día dice su número. */
export function DayPlot({ title, days, label }: { title: string; days: { d: string; n: number }[]; label: (n: number) => string }) {
  const [pick, setPick] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.n));
  const on = pick !== null ? days[pick] : null;
  return (
    <section className="card vi-days">
      <div className="vi-dh"><h2>{title}</h2><p aria-live="polite">{on ? <><b>{label(on.n)}</b> · {day(on.d, { weekday: 'short', day: 'numeric', month: 'short' })}</> : 'Toca un día'}</p></div>
      <div className="vi-plot" style={{ '--n': days.length } as CSSProperties} onPointerLeave={(e) => e.pointerType === 'mouse' && setPick(null)}>
        <span className="vi-max" aria-hidden="true">{max}</span>
        {days.map((d, i) => (
          <button key={d.d} type="button" className={pick === i ? 'on' : ''} aria-label={`${day(d.d)}: ${label(d.n)}`} onClick={() => setPick(i)} onFocus={() => setPick(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && setPick(i)}>
            <i style={{ height: `${(d.n / max) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className="vi-x" aria-hidden="true"><span>{days[0] && day(days[0].d)}</span><span>Hoy</span></div>
    </section>
  );
}
