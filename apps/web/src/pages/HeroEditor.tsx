import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { PfHero } from '../components/PfHero';
import { L, type Lang } from '../lib/portfolioText';
import { handle, mediaUrl } from '../lib/portfolio';
import type { DraftForm } from '../lib/draft';
import { DEFAULT_SHELF, FONTS, MAX_TAGS, TAG_SHAPES, TYPES, newTag, typeVars, onColor, HERO_LOOK, KIND_NAME, LIMITS, SHAPES, contrast, newEl, type ElKind, type HeroCfg, type HeroEl, type HeroPart, type HeroTag, type Layer, type ShelfItem, type TagShape, type TypeKey } from '../lib/site';
import './hero-editor.css';

const SWATCHES = ['#F9F7F2', '#E3E6DA', '#EFE9DD', '#F4D9DF', '#E9C46A', '#C9A24B', '#C5667A', '#33452F', '#2F030D', '#1B1B17'];
const TAG_COLORS = ['#FF7DB8', '#FF4FA3', '#FF8A5C', '#C2572F', '#F6D66B', '#C8E66E', '#9CC9FF', '#1F4379', '#CDB4F6', '#F9F7F2', '#1B1B17'];
const LAYERS: [Layer, string][] = [['back', 'Detrás del nombre'], ['mid', 'Detrás de la foto'], ['front', 'Adelante']];
const PARTS: [HeroPart, string][] = [['kicker', 'Línea pequeña sobre el nombre'], ['chips', 'Botones pequeños'], ['headline', 'Frase principal (qué haces)'], ['button', 'Botón grande'], ['socials', 'Íconos de redes'], ['email', 'Correo']];
const ADD: [string, () => HeroEl][] = [
  ['Texto', () => newEl('texto')],
  ['Nota de papel', () => newEl('nota')],
  ['Etiqueta', () => newEl('etiqueta')],
  ...Object.entries(SHAPES).map(([k, s]): [string, () => HeroEl] => [s.name, () => newEl('forma', { shape: k })])
];
type TagTab = 'texto' | 'color' | 'forma' | 'tamano' | 'girar';
const TAG_TABS: [TagTab, string][] = [['texto', 'Texto'], ['color', 'Color'], ['forma', 'Forma'], ['tamano', 'Tamaño'], ['girar', 'Girar']];
type Tab = 'texto' | 'tamano' | 'transparencia' | 'girar' | 'color' | 'fondo' | 'letra' | 'capa';
const TAB: Record<Tab, string> = { texto: 'Texto', tamano: 'Tamaño', transparencia: 'Transparencia', girar: 'Girar', color: 'Color', fondo: 'Fondo', letra: 'Letra', capa: 'Capa' };
const tabsFor = (k: ElKind): Tab[] =>
  k === 'imagen' ? ['tamano', 'transparencia', 'girar', 'capa'] : k === 'forma' ? ['tamano', 'transparencia', 'girar', 'color', 'capa'] : ['texto', 'tamano', 'transparencia', 'girar', 'letra', 'color', ...(k === 'texto' ? [] : ['fondo' as const]), 'capa'];

function Slide({ label, value, min, max, step = 1, unit = '%', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (n: number) => void }) {
  return (
    <label className="he-slide">
      <span>{label}<b>{Math.round(value * 10) / 10}{unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
export function Colors({ value, onChange, label, list = SWATCHES }: { list?: string[]; value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div className="he-colors" role="group" aria-label={label}>
      {list.map((c) => <button key={c} type="button" style={{ background: c }} className={c.toLowerCase() === value.toLowerCase() ? 'on' : ''} aria-label={`Color ${c}`} aria-pressed={c.toLowerCase() === value.toLowerCase()} onClick={() => onChange(c)} />)}
      <label className="he-any" style={{ background: value }}><span>Otro color</span><input type="color" value={value} onChange={(e) => onChange(e.target.value)} /></label>
    </div>
  );
}

/** Las letras del portafolio, cada una con su muestra. */
export function TypePicker({ value, onChange }: { value: TypeKey; onChange: (k: TypeKey) => void }) {
  return (
    <div className="he-types" role="group" aria-label="Letra del portafolio">
      {(Object.keys(TYPES) as TypeKey[]).map((k) => (
        <button key={k} type="button" className={k === value ? 'on' : ''} aria-pressed={k === value} aria-label={`Letra ${TYPES[k].name}`} onClick={() => onChange(k)}>
          <span style={{ fontFamily: TYPES[k].dis, fontWeight: TYPES[k].weight, textTransform: TYPES[k].up ? 'uppercase' : 'none' }}>Dailin <em style={{ fontFamily: TYPES[k].acc }}>Creates</em></span>
          <small>{TYPES[k].name}</small>
        </button>
      ))}
    </div>
  );
}

type Props = { onType: (k: TypeKey) => void; f: DraftForm; onChange: (h: HeroCfg) => void; onUpload: (file: File) => Promise<string | null>; uploading: boolean; /** Muestras publicadas que puede enseñar el teléfono del estante. */ works: { path: string; name: string; ai: boolean }[] };

export function HeroEditor({ f, onChange, onType, onUpload, uploading, works }: Props) {
  const h = f.hero;
  const [sel, setSelRaw] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('tamano');
  const [lang, setLang] = useState<Lang>('es');
  const [wide, setWide] = useState(false);
  const [live, setLive] = useState<HeroCfg | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 340, h: 640 });
  const drag = useRef<{ id: string; sx: number; sy: number; x: number; y: number; w: number; h: number; moved: boolean } | null>(null);
  const design = wide ? 1280 : 390;
  const scale = box.w / design;
  const cur = live ?? h;
  const el = cur.els.find((e) => e.id === sel);
  const tag = h.style === 'estante' ? cur.tags.find((x) => x.id === sel) : undefined;
  const [tagTab, setTagTab] = useState<TagTab>('texto');
  const name = f.display_name.replace(/\s+UGC$/i, '').trim();
  const [first, ...rest] = name.split(' ');

  const setSel = (id: string | null) => {
    setSelRaw(id);
    const e = h.els.find((x) => x.id === id);
    if (e && !tabsFor(e.kind).includes(tab)) setTab('tamano');
  };
  // Los mini tags están más abajo en la portada: se sube hasta el teléfono para que el panel no los tape.
  // Se mueve la ventana, no la portada: `scrollIntoView` corre también la caja de adentro y descuadra todo.
  const show = (low: boolean) => {
    const w = wrap.current;
    const to = (low && w?.querySelector('.pfx-shelf')) || w;
    if (to) window.scrollBy({ top: to.getBoundingClientRect().top - (low ? 96 : 66), behavior: 'smooth' });
  };
  // Al elegir desde la lista de abajo, sube a la portada para ver el cambio.
  const fromList = (id: string) => {
    setSel(sel === id ? null : id);
    if (sel !== id) show(h.style === 'estante' && h.tags.some((x) => x.id === id));
  };
  const up = (p: Partial<HeroCfg>) => onChange({ ...h, ...p });
  const upEl = (id: string, p: Partial<HeroEl>) => up({ els: h.els.map((e) => (e.id === id ? { ...e, ...p } : e)) });
  const upTag = (id: string, p: Partial<HeroTag>) => up({ tags: h.tags.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  function addTag(x: HeroTag) {
    up({ tags: [...h.tags, x] });
    setSelRaw(x.id);
    setTagTab('texto');
    show(true);
  }
  const label = (e: HeroEl) => (e.kind === 'forma' ? SHAPES[e.shape].name : e.kind === 'imagen' ? 'Imagen' : e.es.replace(/\s+/g, ' ').trim().slice(0, 18) || KIND_NAME[e.kind]);

  // Ajusta la vista al ancho disponible y a la altura real de la portada.
  useLayoutEffect(() => {
    const w = wrap.current;
    const c = canvas.current;
    if (!w || !c) return undefined;
    const fit = () => setBox({ w: w.clientWidth, h: c.offsetHeight });
    const ro = new ResizeObserver(fit);
    ro.observe(w);
    ro.observe(c);
    fit();
    return () => ro.disconnect();
  }, [wide]);

  // Marco de selección sobre el elemento elegido.
  useEffect(() => {
    const r = ring.current;
    const w = wrap.current;
    if (!r || !w) return undefined;
    const place = () => {
      const t = sel ? w.querySelector<HTMLElement>(`[data-el="${sel}"]`) : null;
      if (!t) {
        r.style.display = 'none';
        return;
      }
      const a = t.getBoundingClientRect();
      const b = w.getBoundingClientRect();
      Object.assign(r.style, { display: 'block', left: `${a.left - b.left - 4}px`, top: `${a.top - b.top - 4}px`, width: `${a.width + 8}px`, height: `${a.height + 8}px` });
    };
    place();
    const t = window.setTimeout(place, 350);
    return () => window.clearTimeout(t);
  }, [sel, cur, lang, box, wide, f.portrait, f.site.type]);

  // Un toque elige; con algo elegido, arrastrar en cualquier parte de la portada lo mueve.
  function down(e: RPointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const ids = document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest<HTMLElement>('[data-el]')).filter((x): x is HTMLElement => !!x && !!wrap.current?.contains(x)).map((x) => x.dataset.el as string);
    const own = ids.find((i) => i !== 'foto' && i !== 'nombre');
    const target = sel && ids.includes(sel) ? sel : own ?? ids[0] ?? null;
    if (!target) return setSel(null);
    const already = target === sel;
    setSel(target);
    if (target === 'nombre' || (e.pointerType === 'touch' && !already)) return;
    const st = wrap.current?.querySelector('[data-stage]')?.getBoundingClientRect();
    if (!st) return;
    const it = shelf ? h.tags.find((x) => x.id === target) : h.els.find((x) => x.id === target);
    drag.current = { id: target, sx: e.clientX, sy: e.clientY, x: it ? it.x : h.photoX, y: it ? it.y : h.photoY, w: st.width, h: st.height, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: RPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    const nx = d.x + (dx / d.w) * 100;
    const ny = d.y + (dy / d.h) * 100;
    const r1 = (n: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, n)) * 10) / 10;
    if (shelf) return setLive({ ...h, tags: h.tags.map((x) => (x.id === d.id ? { ...x, x: r1(nx, 0, 100), y: r1(ny, -45, 100) } : x)) });
    setLive(d.id === 'foto' ? { ...h, photoX: r1(nx, -60, 60), photoY: r1(ny, -40, 60) } : { ...h, els: h.els.map((x) => (x.id === d.id ? { ...x, x: r1(nx, -15, 115), y: r1(ny, -45, 110) } : x)) });
  }
  function end() {
    if (drag.current?.moved && live) onChange(live);
    drag.current = null;
    setLive(null);
  }
  function nudge(dx: number, dy: number) {
    if (tag) upTag(tag.id, { x: Math.max(0, Math.min(100, tag.x + dx)), y: Math.max(-45, Math.min(100, tag.y + dy)) });
    else if (sel === 'foto') up({ photoX: Math.max(-60, Math.min(60, h.photoX + dx)), photoY: Math.max(-40, Math.min(60, h.photoY + dy)) });
    else if (el) upEl(el.id, { x: Math.max(-15, Math.min(115, el.x + dx)), y: Math.max(-45, Math.min(110, el.y + dy)) });
  }
  function add(e: HeroEl) {
    up({ els: [...h.els, e] });
    setSelRaw(e.id);
    setTab(e.kind === 'forma' || e.kind === 'imagen' ? 'tamano' : 'texto');
    show(false);
  }
  async function image(file: File | undefined, id?: string) {
    if (!file) return;
    const path = await onUpload(file);
    if (!path) return;
    if (id) upEl(id, { path });
    else add(newEl('imagen', { path }));
  }

  const shelf = h.style === 'estante';
  const setStyle = (style: HeroCfg['style']) => {
    if (style === h.style) return;
    setSelRaw(null);
    up({ style, ...HERO_LOOK[style], shelf: h.shelf.length ? h.shelf : DEFAULT_SHELF });
  };
  const upShelf = (id: string, p: Partial<ShelfItem>) => up({ shelf: h.shelf.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const swap = (i: number, j: number) => up({ shelf: h.shelf.map((x, k) => (k === i ? h.shelf[j] : k === j ? h.shelf[i] : x)) });
  async function product(file: File | undefined, id?: string) {
    if (!file) return;
    const path = await onUpload(file);
    if (!path) return;
    if (id) return upShelf(id, { path });
    const w = works[0];
    up({ shelf: [...h.shelf, { id: newEl('imagen').id, path, media: w?.path ?? path, tag: w?.ai ? 'ia' : '', es: 'Producto', en: 'Product', size: 50 }] });
  }

  const tabs = el ? tabsFor(el.kind) : [];
  const t = el && tabs.includes(tab) ? tab : tabs[0];
  const portrait = f.portrait ? mediaUrl(f.portrait) : '';
  const look = { ...typeVars(f.site.type), '--u': `${design / 100}px`, '--cream': f.site.paper, '--ink': f.site.ink, '--g': f.site.accent, width: design, minHeight: 0, transform: `scale(${scale})`, transformOrigin: '0 0' } as CSSProperties;

  const arrows = (
    <div className="he-nudge" role="group" aria-label="Mover poco a poco">
      <button type="button" onClick={() => nudge(-1, 0)} aria-label="Izquierda">←</button>
      <button type="button" onClick={() => nudge(0, -1)} aria-label="Arriba">↑</button>
      <button type="button" onClick={() => nudge(0, 1)} aria-label="Abajo">↓</button>
      <button type="button" onClick={() => nudge(1, 0)} aria-label="Derecha">→</button>
    </div>
  );

  const panel = sel && (
    <div className="he-panel" role="region" aria-label="Ajustes del elemento">
      <div className="he-panel-h">
        <b>{sel === 'foto' ? 'Tu foto' : sel === 'nombre' ? 'Tu nombre' : sel === 'fondo' ? 'Fondo de la portada' : tag ? tag.es || 'Mini tag' : el ? label(el) : ''}</b>
        <button type="button" onClick={() => setSel(null)}>Listo</button>
      </div>
      {sel === 'fondo' && <Colors label="Fondo" value={h.bg} onChange={(bg) => up({ bg })} />}
      {sel === 'nombre' && (
        <>
          <TypePicker value={f.site.type} onChange={onType} />
          <Slide label="Tamaño" value={h.nameSize} min={40} max={125} onChange={(nameSize) => up({ nameSize })} />
          <Slide label="Transparencia" value={100 - h.nameOp} min={0} max={100} onChange={(n) => up({ nameOp: 100 - n })} />
          <Colors label="Color del nombre" value={h.nameColor} onChange={(nameColor) => up({ nameColor })} />
          {h.nameOp > 40 && contrast(h.nameColor, h.bg) < 3 && <p className="he-warn">Ese color casi no se lee sobre el fondo.</p>}
        </>
      )}
      {sel === 'foto' && (
        <>
          <Slide label="Tamaño" value={h.photoSize} min={40} max={150} onChange={(photoSize) => up({ photoSize })} />
          <Slide label="Transparencia" value={100 - h.photoOp} min={0} max={100} onChange={(n) => up({ photoOp: 100 - n })} />
          <div className="he-row">
            <div className="he-seg">
              <button type="button" className={!h.photoBack ? 'on' : ''} aria-pressed={!h.photoBack} onClick={() => up({ photoBack: false })}>Delante del nombre</button>
              <button type="button" className={h.photoBack ? 'on' : ''} aria-pressed={h.photoBack} onClick={() => up({ photoBack: true })}>Detrás</button>
            </div>
            {arrows}
          </div>
        </>
      )}
      {tag && (
        <>
          <div className="he-tabs" role="group" aria-label="Qué ajustar">
            {TAG_TABS.map(([k, n]) => <button key={k} type="button" className={k === tagTab ? 'on' : ''} aria-pressed={k === tagTab} onClick={() => setTagTab(k)}>{n}</button>)}
          </div>
          <div className="he-body">
            {tagTab === 'texto' && (
              <div className="he-two">
                <label>Español<input maxLength={40} value={tag.es} onChange={(e) => upTag(tag.id, { es: e.target.value })} /></label>
                <label>English<input maxLength={40} value={tag.en} placeholder={tag.es} onChange={(e) => upTag(tag.id, { en: e.target.value })} /></label>
              </div>
            )}
            {tagTab === 'color' && (
              <>
                <span className="he-cap">Color del tag</span>
                <Colors label="Color del tag" list={TAG_COLORS} value={tag.bg} onChange={(bg) => upTag(tag.id, { bg })} />
                <span className="he-cap">Color de la letra</span>
                <Colors label="Color de la letra" list={['#1B1B17', '#F9F7F2']} value={tag.color || onColor(tag.bg)} onChange={(color) => upTag(tag.id, { color })} />
                {tag.color && <button type="button" className="he-link" onClick={() => upTag(tag.id, { color: '' })}>Letra automática</button>}
                {contrast(tag.color || onColor(tag.bg), tag.bg) < 3 && <p className="he-warn">Esa letra casi no se lee sobre ese color.</p>}
              </>
            )}
            {tagTab === 'forma' && <div className="he-seg">{(Object.keys(TAG_SHAPES) as TagShape[]).map((k) => <button key={k} type="button" className={tag.shape === k ? 'on' : ''} aria-pressed={tag.shape === k} onClick={() => upTag(tag.id, { shape: k })}>{TAG_SHAPES[k]}</button>)}</div>}
            {tagTab === 'tamano' && <Slide label="Tamaño" value={tag.size} min={60} max={260} step={5} onChange={(size) => upTag(tag.id, { size })} />}
            {tagTab === 'girar' && <Slide label="Girar" value={tag.rot} min={-180} max={180} unit="°" onChange={(rot) => upTag(tag.id, { rot })} />}
          </div>
          <div className="he-row">
            {arrows}
            {h.tags.length < MAX_TAGS && <button type="button" className="he-link" onClick={() => addTag({ ...tag, id: newTag(tag.shape).id, y: Math.min(100, tag.y + 9) })}>Duplicar</button>}
            <button type="button" className="he-link" onClick={() => { up({ tags: h.tags.filter((x) => x.id !== tag.id) }); setSelRaw(null); }}>Quitar</button>
          </div>
        </>
      )}
      {el && !shelf && (
        <>
          <div className="he-tabs" role="group" aria-label="Qué ajustar">
            {tabs.map((x) => <button key={x} type="button" className={x === t ? 'on' : ''} aria-pressed={x === t} onClick={() => setTab(x)}>{TAB[x]}</button>)}
          </div>
          <div className="he-body">
            {t === 'texto' && (
              <div className="he-two">
                <label>Español<textarea rows={2} value={el.es} onChange={(e) => upEl(el.id, { es: e.target.value })} /></label>
                <label>English<textarea rows={2} value={el.en} placeholder={el.es} onChange={(e) => upEl(el.id, { en: e.target.value })} /></label>
              </div>
            )}
            {t === 'tamano' && <Slide label="Tamaño" value={el.size} min={LIMITS[el.kind][0]} max={LIMITS[el.kind][1]} step={0.2} onChange={(size) => upEl(el.id, { size })} />}
            {t === 'transparencia' && <Slide label="Transparencia" value={100 - el.op} min={0} max={95} onChange={(n) => upEl(el.id, { op: 100 - n })} />}
            {t === 'girar' && <Slide label="Girar" value={el.rot} min={-180} max={180} unit="°" onChange={(rot) => upEl(el.id, { rot })} />}
            {t === 'color' && <Colors label="Color" value={el.color} onChange={(color) => upEl(el.id, { color })} />}
            {t === 'fondo' && <Colors label="Fondo del elemento" value={el.bg} onChange={(bg) => upEl(el.id, { bg })} />}
            {t === 'letra' && (
              <div className="he-fonts">{Object.entries(FONTS).map(([k, x]) => <button key={k} type="button" className={el.font === k ? 'on' : ''} aria-pressed={el.font === k} style={{ fontFamily: x.css, fontStyle: k === 'cursiva' ? 'italic' : undefined }} onClick={() => upEl(el.id, { font: k })}>{x.name}</button>)}</div>
            )}
            {t === 'capa' && <div className="he-seg">{LAYERS.map(([k, n]) => <button key={k} type="button" className={el.layer === k ? 'on' : ''} aria-pressed={el.layer === k} onClick={() => upEl(el.id, { layer: k })}>{n}</button>)}</div>}
          </div>
          <div className="he-row">
            {arrows}
            <button type="button" className="he-link" onClick={() => add({ ...el, id: newEl(el.kind).id, x: Math.min(110, el.x + 6), y: Math.min(105, el.y + 6) })}>Duplicar</button>
            <button type="button" className="he-link" onClick={() => { up({ els: h.els.filter((x) => x.id !== el.id) }); setSelRaw(null); }}>Quitar</button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <section className={`he${sel ? ' has-panel' : ''}`} aria-label="Portada">
      <p className="muted">Toca algo en la portada para elegirlo. Después arrástralo o usa los controles.</p>
      <div className="he-seg small" role="group" aria-label="Estilo de la portada">
        {([['estante', 'Teléfono y productos'], ['clasica', 'Mi foto']] as const).map(([k, n]) => <button key={k} type="button" className={h.style === k ? 'on' : ''} aria-pressed={h.style === k} onClick={() => setStyle(k)}>{n}</button>)}
      </div>
      <div className="pa-bar">
        <div className="he-seg small">
          <button type="button" className={!wide ? 'on' : ''} aria-pressed={!wide} onClick={() => setWide(false)}>Teléfono</button>
          <button type="button" className={wide ? 'on' : ''} aria-pressed={wide} onClick={() => setWide(true)}>Computadora</button>
        </div>
        <div className="he-seg small">
          <button type="button" className={lang === 'es' ? 'on' : ''} aria-pressed={lang === 'es'} onClick={() => setLang('es')}>ES</button>
          <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
        </div>
      </div>

      <div className={`he-stage${wide ? ' wide' : ''}${sel ? ' armed' : ''}`} ref={wrap} style={{ height: box.h * scale }} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onClickCapture={(e) => e.preventDefault()}>
        <div className="pfx" ref={canvas} style={look}>
          <PfHero cfg={cur} lang={lang} kicker={(lang === 'en' && f.en_kicker) || f.kicker || L[lang].kickerDefault} first={first || 'Dailin'} second={rest.length ? rest.join(' ') : 'Creates'} headline={(lang === 'en' && f.en_headline) || f.headline} aiNote={L[lang].heroAi} portrait={portrait} alt="" specs="" email={f.contact_email} mail="#" ig={handle(f.instagram)} tt={handle(f.tiktok)} />
        </div>
        <div className="he-ring" ref={ring} aria-hidden="true" />
      </div>

      <div className="he-list" role="group" aria-label="Elementos de la portada">
        {([['nombre', 'Nombre'], ...(portrait && !shelf ? [['foto', 'Foto']] : []), ['fondo', 'Fondo']] as [string, string][]).map(([k, n]) => (
          <button key={k} type="button" className={`chip-btn${sel === k ? ' on' : ''}`} aria-pressed={sel === k} onClick={() => fromList(k)}>{n}</button>
        ))}
        {shelf && h.tags.map((x) => <button key={x.id} type="button" className={`chip-btn${sel === x.id ? ' on' : ''}`} aria-pressed={sel === x.id} onClick={() => fromList(x.id)}>{x.es || 'Mini tag'}</button>)}
        {!shelf && h.els.map((e) => <button key={e.id} type="button" className={`chip-btn${sel === e.id ? ' on' : ''}`} aria-pressed={sel === e.id} onClick={() => fromList(e.id)}>{label(e)}</button>)}
      </div>

      {shelf && (
        <section className="card form">
          <h2>Mini tags</h2>
          <p className="muted">{h.tags.length < MAX_TAGS ? 'Agrega uno, escribe lo que quieras y arrástralo a su lugar.' : `Ya tienes ${MAX_TAGS}, el máximo. Quita uno para agregar otro.`}</p>
          <div className="he-add">
            {(Object.keys(TAG_SHAPES) as TagShape[]).map((k) => <button key={k} type="button" className="btn ghost small" disabled={h.tags.length >= MAX_TAGS} onClick={() => addTag(newTag(k))}>+ {TAG_SHAPES[k]}</button>)}
          </div>
        </section>
      )}
      {shelf ? (
        <section className="card form">
          <h2>Productos</h2>
          <p className="muted">Cada producto abre una muestra en el teléfono. En pantallas pequeñas salen los cuatro del centro.</p>
          {h.shelf.map((x, i) => (
            <div key={x.id} className="he-prod">
              <div className="he-prod-h">
                <img src={mediaUrl(x.path)} alt="" />
                <b>{x.es || `Producto ${i + 1}`}</b>
                <button type="button" disabled={i === 0} aria-label="Mover a la izquierda" onClick={() => swap(i, i - 1)}>←</button>
                <button type="button" disabled={i === h.shelf.length - 1} aria-label="Mover a la derecha" onClick={() => swap(i, i + 1)}>→</button>
              </div>
              <details>
                <summary>Cambiar</summary>
                <label>Se ve en el teléfono
                  <select value={x.media} onChange={(e) => upShelf(x.id, { media: e.target.value, tag: works.find((w) => w.path === e.target.value)?.ai ? 'ia' : x.tag === 'ia' ? '' : x.tag })}>
                    {!works.some((w) => w.path === x.media) && <option value={x.media}>Muestra actual</option>}
                    {works.map((w) => <option key={w.path} value={w.path}>{w.name}</option>)}
                  </select>
                </label>
                <label>Aviso en el teléfono
                  <select value={x.tag} onChange={(e) => upShelf(x.id, { tag: e.target.value as ShelfItem['tag'] })}>
                    <option value="propia">Muestra propia, no pagada</option>
                    <option value="ia">Concepto creado con IA</option>
                    <option value="">Sin aviso (trabajo para la marca)</option>
                  </select>
                </label>
                <div className="he-two">
                  <label>Nombre<input value={x.es} onChange={(e) => upShelf(x.id, { es: e.target.value })} /></label>
                  <label>English<input value={x.en} placeholder={x.es} onChange={(e) => upShelf(x.id, { en: e.target.value })} /></label>
                </div>
                <Slide label="Tamaño" value={x.size} min={15} max={95} onChange={(size) => upShelf(x.id, { size })} />
                <div className="he-add">
                  <label className={`btn ghost small${uploading ? ' busy' : ''}`}>{uploading ? 'Subiendo…' : 'Cambiar PNG'}<input type="file" accept="image/*" disabled={uploading} onChange={(e) => { const y = e.target.files?.[0]; e.target.value = ''; void product(y, x.id); }} /></label>
                  {h.shelf.length > 1 && <button type="button" className="he-link" onClick={() => up({ shelf: h.shelf.filter((y) => y.id !== x.id) })}>Quitar</button>}
                </div>
              </details>
            </div>
          ))}
          {h.shelf.length < 8 && (
            <div className="he-add">
              <label className={`btn pink small${uploading ? ' busy' : ''}`}>{uploading ? 'Subiendo…' : 'Agregar producto (PNG)'}<input type="file" accept="image/*" disabled={uploading} onChange={(e) => { const y = e.target.files?.[0]; e.target.value = ''; void product(y); }} /></label>
            </div>
          )}
        </section>
      ) : (
      <section className="card">
        <h2>Agregar a la portada</h2>
        <div className="he-add">
          <label className={`btn pink small${uploading ? ' busy' : ''}`}>
            {uploading ? 'Subiendo…' : 'Foto o PNG'}
            <input type="file" accept="image/*" disabled={uploading} onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; void image(x); }} />
          </label>
          {ADD.map(([n, make]) => <button key={n} type="button" className="btn ghost small" disabled={h.els.length >= 40} onClick={() => add(make())}>{n}</button>)}
        </div>
      </section>
      )}

      <section className="card form">
        <h2>Botones y enlaces</h2>
        {PARTS.filter(([k]) => !shelf || k !== 'chips').map(([k, n]) => (
          <label key={k} className="he-check">
            <input type="checkbox" checked={!h.hide.includes(k)} onChange={(e) => up({ hide: e.target.checked ? h.hide.filter((x) => x !== k) : [...h.hide, k] })} /> {n}
          </label>
        ))}
        {!shelf && !h.hide.includes('chips') && [0, 1, 2].map((i) => {
          const c = h.chips[i] ?? { es: '', en: '' };
          const set = (p: Partial<typeof c>) => up({ chips: [0, 1, 2].map((j) => (j === i ? { ...c, ...p } : h.chips[j] ?? { es: '', en: '' })) });
          return (
            <div key={i} className="he-two">
              <label>Botón pequeño {i + 1}<input value={c.es} onChange={(e) => set({ es: e.target.value })} /></label>
              <label>English<input value={c.en} placeholder={c.es} onChange={(e) => set({ en: e.target.value })} /></label>
            </div>
          );
        })}
        {!h.hide.includes('button') && (
          <>
            <div className="he-two">
              <label>Botón grande<input value={h.button.es} onChange={(e) => up({ button: { ...h.button, es: e.target.value } })} /></label>
              <label>English<input value={h.button.en} placeholder={h.button.es} onChange={(e) => up({ button: { ...h.button, en: e.target.value } })} /></label>
            </div>
            <span className="he-cap">Color del botón grande</span>
            <Colors label="Color del botón grande" value={h.btnColor} onChange={(btnColor) => up({ btnColor })} />
          </>
        )}
      </section>
      {panel && createPortal(panel, document.body)}
    </section>
  );
}
