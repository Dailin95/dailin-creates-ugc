import { SALE } from '../lib/edicion';
import { BrandName } from './BrandName';
import { me } from '../lib/yo';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Link, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { HUBS, MODULES, hubOf, iconOf, type Hub } from '../lib/modules';
import { applyLook, applyMotion, loadPrefs, pullPrefs } from '../lib/prefs';
import { setIcon } from '../lib/favicon';
import { usePlace } from '../lib/place';
import { ToastProvider } from '../lib/toast';
import { reveal } from '../lib/search';
import { useBrain } from '../lib/brain';
import { Guard } from './Guard';
import { Palette } from './Palette';
import { Icon } from './Icon';
import { RefreshButton } from './RefreshButton';
import { Bell } from './Bell';
import { calChanged } from '../lib/notices';
import { UpdateWatch } from './UpdateWatch';
import { SpaceWatch } from './SpaceWatch';
import { WordWatch } from './WordBox';
import { PackWatch } from './PackWatch';
import { MirrorWatch } from './MirrorWatch';
import { DriveWatch } from './DriveWatch';
import '../motion.css';
import '../wide.css';
import '../sky.css';
import './collapse.css';
import './phone.css';
import '../pages/menu.css';
import '../sol.css';
import '../cristal.css';

type Glide = { x: number; y: number; w: number; h: number; show: boolean; ready: boolean };

/** Mide el elemento activo de un menú para que el óvalo rosa se deslice hasta él. */
function useGlide(ref: RefObject<HTMLElement | null>, selector: string, key: string) {
  const [g, setG] = useState<Glide>({ x: 0, y: 0, w: 0, h: 0, show: false, ready: false });
  const measure = useCallback(() => {
    const el = ref.current?.querySelector<HTMLElement>(selector);
    if (!el) {
      setG((p) => ({ ...p, show: false }));
      return;
    }
    setG((p) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, show: true, ready: p.show }));
  }, [ref, selector]);
  useLayoutEffect(() => measure(), [measure, key]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);
  return g;
}

const glideStyle = (g: Glide) => ({
  width: g.w,
  height: g.h,
  transform: `translate(${g.x}px, ${g.y}px)`,
  opacity: g.show ? 1 : 0
});

/** Las tarjetas aparecen con un pequeño ascenso cuando llegan a la pantalla. */
function useReveal(rootRef: RefObject<HTMLElement | null>, key: string) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
      },
      { threshold: 0.04, rootMargin: '0px 0px -5% 0px' }
    );
    const seen = new WeakSet<Element>();
    const scan = () =>
      root.querySelectorAll('.card, .tile, .empty').forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        el.classList.add('reveal');
        io.observe(el);
      });
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(root, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [rootRef, key]);
}

/** Los puestos que van siempre a mano en el teléfono; lo demás está en Menú. */
const PHONE = ['Hoy', 'Grabar', 'Publicar', 'Galería'];

/** Las pantallas de un mismo puesto, juntas. La abierta siempre queda a la vista. */
function HubTabs({ hub, path }: { hub: Hub; path: string }) {
  const row = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const [box, on] = [row.current, row.current?.querySelector<HTMLElement>('.on')];
    if (box && on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
  }, [path]);
  return (
    <nav className="hub-tabs" ref={row} aria-label={hub.label}>
      {hub.tabs.filter((t) => !t.inner || t.to === path).map((t) => (
        <Link key={t.to} to={t.to} className={`chip-btn${t.to === path ? ' on' : ''}`} aria-current={t.to === path ? 'page' : undefined}>{t.label}</Link>
      ))}
    </nav>
  );
}

export function Shell() {
  const groups = Array.from(new Set(HUBS.map((h) => h.group)));
  const { pathname, search, state, key } = useLocation();
  const hub = hubOf(pathname);
  const navType = useNavigationType();
  const goBack = usePlace();
  const brain = useBrain()?.pct ?? null;
  // La vista previa del portafolio ya trae su enlace para volver.
  const showBack = pathname !== '/centro' && !pathname.endsWith('/portafolio/vista');
  const side = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const gSide = useGlide(side, '.item.active', pathname);
  // La opción abierta siempre queda a la vista dentro del menú.
  useEffect(() => {
    const [box, it] = [side.current, side.current?.querySelector<HTMLElement>('.item.active')];
    if (!box || !it) return;
    const [top, end] = [it.offsetTop - 60, it.offsetTop + it.offsetHeight + 60];
    if (top < box.scrollTop || end > box.scrollTop + box.clientHeight) box.scrollTop = it.offsetTop - box.clientHeight / 2;
  }, [pathname]);
  const gTabs = useGlide(tabs, '.tab.active', pathname);
  const [rev, setRev] = useState(0);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('dc-side-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const toggleSide = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem('dc-side-collapsed', c ? '0' : '1');
      } catch {
        /* sin almacenamiento: solo dura esta sesión */
      }
      return !c;
    });
  useReveal(content, pathname + rev);
  // Lo elegido en el buscador: baja hasta eso y lo resalta.
  const find = (state as { find?: string } | null)?.find;
  useEffect(() => {
    if (!find || navType === 'POP' || !content.current) return undefined;
    return reveal(content.current, find);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const here = MODULES.find((m) => m.to === pathname)?.label.replace(/\s*\(.*\)$/, '');
  // Un resultado del buscador en la misma pantalla la vuelve a abrir con ese texto o video.
  const sp = new URLSearchParams(search);
  const asked = `${sp.get('q') ?? ''}|${pathname.endsWith('/terminados') || pathname.endsWith('/montaje') ? sp.get('v') ?? '' : ''}|${sp.get('g') ?? ''}|${pathname.endsWith('/studio') || pathname.endsWith('/series-ia') ? sp.get('p') ?? '' : ''}|${pathname.endsWith('/calendario') ? `${sp.get('d') ?? ''}${sp.get('e') ?? ''}` : ''}|${sp.get('abrir') ?? ''}`;

  // Ajustes de este usuario: movimiento reducido y preferencias guardadas en la nube.
  useEffect(() => {
    let alive = true;
    applyMotion(loadPrefs());
    void pullPrefs().then((p) => {
      if (!p || !alive) return;
      applyMotion(p);
      applyLook(p);
    });
    return () => {
      alive = false;
    };
  }, []);

  // El estilo del Centro se quita al salir para no tocar el portafolio público.
  useLayoutEffect(() => {
    applyLook(loadPrefs());
    setIcon('studio');
    return () => applyLook(null);
  }, []);

  // Barra de avance al hacer scroll.
  useEffect(() => {
    let r = 0;
    const on = () => {
      cancelAnimationFrame(r);
      r = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
      });
    };
    window.addEventListener('scroll', on, { passive: true });
    on();
    return () => {
      window.removeEventListener('scroll', on);
      cancelAnimationFrame(r);
    };
  }, [pathname]);

  return (
    <ToastProvider>
      <div className="scroll-bar" ref={bar} aria-hidden="true" />
      <Palette />
      <UpdateWatch />
      <SpaceWatch />
      <PackWatch />
      <MirrorWatch />
      {!SALE && <DriveWatch />}
      <WordWatch pathname={pathname} />
      <RefreshButton onRefresh={() => { setRev((r) => r + 1); calChanged(); }} />
      <Bell />
      <div className="glow" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      {collapsed && (
        <button type="button" className="side-open" onClick={toggleSide} aria-label="Mostrar menú">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      )}
      <div className={`shell${collapsed ? ' collapsed' : ''}${pathname.endsWith('/portafolio/vista') ? '' : ' has-back'}`}>
        <nav className={`side${gSide.show ? ' has-glide' : ''}`} aria-label="Navegación" ref={side}>
          <span className={`glide${gSide.ready ? ' ready' : ''}`} style={{ ...glideStyle(gSide), width: `calc(100% - ${gSide.x}px)` }} aria-hidden="true" />
          <button type="button" className="side-toggle" onClick={toggleSide} aria-label="Ocultar menú">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
          <div className="brand">
            <span className="logo">{SALE ? (me().brand[0] ?? 'm').toLowerCase() : 'd'}</span>
            <span className="brand-name">
              {SALE ? <BrandName /> : <>Dailin<br /><i>Creates</i></>}
            </span>
          </div>
          <Link to="/centro/ideas?nueva=1" className="side-new">+ Nueva idea</Link>
          {groups.map((g) => (
            <details key={g} open>
              <summary className="group">{g}</summary>
              {HUBS.filter((h) => h.group === g).map((h) => (
                <Link key={h.label} to={h.tabs[0].to} className={`item${h === hub ? ' active' : ''}`} aria-current={h === hub ? 'page' : undefined}>
                  <Icon d={iconOf(h)} />
                  {h.label}
                  {h.label === 'Mi cerebro' && brain != null && <small>{brain}%</small>}
                </Link>
              ))}
            </details>
          ))}
          <Link to="/centro/mas" className="side-all">Ver todas las pantallas</Link>
        </nav>
        <main className="main">
          {showBack && (
            <button type="button" className="back-btn" onClick={goBack}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" />
              </svg>
              Atrás
            </button>
          )}
          {!pathname.endsWith('/portafolio/vista') && (
            <button type="button" className={`find-bar${showBack ? '' : ' alone'}`} onClick={() => window.dispatchEvent(new Event('dc:palette'))} aria-label="Buscar en todo tu Centro">
              <Icon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5" />
              <span>Buscar<em>{here && showBack ? ` en ${here} y todo` : ' en todo tu Centro'}</em></span>
            </button>
          )}
          <div className="content page" key={`${pathname}:${rev}:${asked}`} ref={content}>
            {hub && hub.tabs.length > 1 && hub.tabs.some((t) => t.to === pathname) && <HubTabs hub={hub} path={pathname} />}
            <Guard><Outlet /></Guard>
          </div>
        </main>
        <nav className={`tabs${gTabs.show ? ' has-glide' : ''}`} aria-label="Principal" ref={tabs}>
          <span className={`glide${gTabs.ready ? ' ready' : ''}`} style={glideStyle(gTabs)} aria-hidden="true" />
          {PHONE.map((l) => {
            const h = HUBS.find((x) => x.label === l)!;
            return (
              <Link key={l} to={h.tabs[0].to} className={`tab${h === hub ? ' active' : ''}`} aria-current={h === hub ? 'page' : undefined}>
                <Icon d={iconOf(h)} />
                {l}
              </Link>
            );
          })}
          <Link to="/centro/mas" className={`tab${!hub || !PHONE.includes(hub.label) ? ' active' : ''}`} aria-current={pathname === '/centro/mas' ? 'page' : undefined}>
            <Icon d="M4 7h16M4 12h16M4 17h16" />
            Menú
          </Link>
        </nav>
      </div>
    </ToastProvider>
  );
}
