import { useDragBoard } from '../lib/dragboard';
import { TypeTag } from './TypeTag';
import '../pages/brands.css';

type P = { id: string; title: string; status: string; series_id: string | null };
const TINT: Record<string, string> = { idea: 'var(--sky)', script: 'var(--butter)', shoot: 'var(--pink-soft)', edit: '#DCCBFF', ready: 'var(--sage)', published: '#E6DCCB' };

/** Tus piezas en columnas por etapa. Se arrastran o pasan a la siguiente con un toque. */
export function PieceBoard<T extends P>({ list, stages, names, onMove, onOpen }: { list: T[]; stages: readonly (readonly [string, string])[]; names: Map<string, string>; onMove: (p: T, stage: string) => void; onOpen: (p: T) => void }) {
  const move = (id: string, stage: string) => {
    const p = list.find((x) => x.id === id);
    if (!p || p.status === stage) return;
    onMove(p, stage);
    requestAnimationFrame(() => show(stage));
  };
  const { board, drag, bind, show } = useDragBoard(list.map((p) => p.id + p.status).join(), move);
  const held = drag?.started ? list.find((p) => p.id === drag.id) : undefined;
  return (
    <>
      <div className={`bk-board pzb${held ? ' dragging' : ''}`} ref={board}>
        {stages.map(([v, l], i) => {
          const col = list.filter((p) => p.status === v);
          const next = stages[i + 1];
          return (
            <section key={v} data-stage={v} className={`bk-col${held && drag?.over === v ? ' over' : ''}`} style={{ ['--tint' as string]: TINT[v] }} aria-label={l}>
              <header><span>{l}</span><em>{col.length}</em></header>
              <div className="bk-stack">
                {col.map((p) => (
                  <div key={p.id} data-card={p.id} className={`bk-card${held?.id === p.id ? ' is-source' : ''}`} {...bind(p.id, v)}>
                    <div className="bk-top">
                      <button type="button" className="bk-grip" aria-label={`Arrastrar ${p.title}`}>⠿</button>
                      {p.series_id && <small>{names.get(p.series_id)}</small>}
                      <TypeTag id={p.id} title={p.title} />
                    </div>
                    <button type="button" className="pzb-t" onClick={() => onOpen(p)}>{p.title}</button>
                    {next && <button type="button" className="pzb-next" onClick={() => move(p.id, next[0])}>Pasar a {next[1]} ›</button>}
                  </div>
                ))}
                {col.length === 0 && <div className="bk-drop">Suelta aquí</div>}
              </div>
            </section>
          );
        })}
      </div>
      {held && drag && (
        <div className="bk-card bk-ghost" style={{ width: drag.w, transform: `translate(${drag.x - drag.dx}px, ${drag.y - drag.dy}px) rotate(2deg)` }} aria-hidden="true">
          <div className="bk-top"><span className="bk-grip">⠿</span></div>
          <b>{held.title}</b>
        </div>
      )}
    </>
  );
}
