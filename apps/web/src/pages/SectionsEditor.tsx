import { BLOCK_TEXTS, L } from '../lib/portfolioText';
import { EMPTY_SITE, contrast, type Block, type SiteCfg, type Two } from '../lib/site';
import { Colors } from '../components/TagPanel';
import { TypePicker } from './HeroEditor';

/** Orden, visibilidad, títulos y colores de las secciones del portafolio. */
export function SectionsEditor({ site, onChange }: { site: SiteCfg; onChange: (s: SiteCfg) => void }) {
  const up = (p: Partial<SiteCfg>) => onChange({ ...site, ...p });
  const move = (i: number, d: -1 | 1) => {
    const o = [...site.order];
    [o[i], o[i + d]] = [o[i + d], o[i]];
    up({ order: o });
  };
  const setText = (k: string, p: Partial<Two>) => up({ texts: { ...site.texts, [k]: { ...(site.texts[k] ?? { es: '', en: '' }), ...p } } });
  const toggle = (b: Block, on: boolean) => up({ hide: on ? site.hide.filter((x) => x !== b) : [...site.hide, b] });
  return (
    <>
      <section className="card form">
        <h2>Secciones</h2>
        <p className="muted">Marca las que se ven y usa las flechas para cambiar el orden. Una sección sin contenido no sale en tu página.</p>
        {site.order.map((b, i) => {
          const s = BLOCK_TEXTS[b];
          return (
            <div key={b} className="se-row">
              <div className="se-h">
                <label className="he-check"><input type="checkbox" checked={!site.hide.includes(b)} onChange={(e) => toggle(b, e.target.checked)} /> {s.name}</label>
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${s.name}`}>↑</button>
                <button type="button" disabled={i === site.order.length - 1} onClick={() => move(i, 1)} aria-label={`Bajar ${s.name}`}>↓</button>
              </div>
              {s.keys.length > 0 && (
                <details>
                  <summary>Cambiar títulos</summary>
                  {s.keys.map(([k, n]) => (
                    <div key={k} className="he-two">
                      <label>{n}<input value={site.texts[k]?.es ?? ''} placeholder={L.es[k]} onChange={(e) => setText(k, { es: e.target.value })} /></label>
                      <label>English<input value={site.texts[k]?.en ?? ''} placeholder={L.en[k]} onChange={(e) => setText(k, { en: e.target.value })} /></label>
                    </div>
                  ))}
                </details>
              )}
            </div>
          );
        })}
      </section>
      <section className="card form">
        <h2>Letra del portafolio</h2>
        <TypePicker value={site.type} onChange={(type) => up({ type })} />
      </section>
      <section className="card form">
        <h2>Colores de la página</h2>
        <label className="check">
          <input type="checkbox" checked={site.skin === 'pop'} onChange={(e) => up({ skin: e.target.checked ? 'pop' : 'clara' })} />
          Cada sección con su color (cielo, rosa y papel)
        </label>
        {site.skin === 'clara' && <>
        <span className="he-cap">Fondo</span>
        <Colors label="Fondo de la página" value={site.paper} onChange={(paper) => up({ paper })} />
        <span className="he-cap">Texto</span>
        <Colors label="Color del texto" value={site.ink} onChange={(ink) => up({ ink })} />
        <span className="he-cap">Acento: cinta, cursivas y contacto</span>
        <Colors label="Color de acento" value={site.accent} onChange={(accent) => up({ accent })} />
        {(contrast(site.ink, site.paper) < 4.5 || contrast(site.accent, site.paper) < 3) && <p className="he-warn">Con esos colores cuesta leer la página. Usa un fondo más claro o un texto más oscuro.</p>}
        <div className="pa-bar" style={{ marginTop: 14 }}>
          <button type="button" className="btn ghost small" onClick={() => up({ paper: EMPTY_SITE.paper, ink: EMPTY_SITE.ink, accent: EMPTY_SITE.accent })}>Volver a los colores originales</button>
        </div>
        </>}
      </section>
    </>
  );
}
