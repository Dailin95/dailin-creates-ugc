import { SALE } from './edicion';

/** Lo que es solo de Dailin: no va en la edición que se vende (cobros por Stripe, firma en línea, su tienda, sus correos y su serie). */
const OWN = new Set(['/centro/adn', '/centro/productos', '/centro/venta', '/centro/tarjetas', '/centro/planner', '/centro/series-ia', '/centro/skills', '/centro/cobros', '/centro/contratos']);
/** Pantallas que hacían lo mismo que otra (quitadas el 2027-01-02 a pedido de Dailin). Su dirección manda a la que queda. La edición que se vende las conserva. */
export const GONE: readonly (readonly [from: string, to: string])[] = SALE ? [] : [['grabacion', 'grabar'], ['edicion', 'montaje'], ['oportunidades', 'ofertas']];
const isGone = (to: string) => GONE.some(([from]) => to === `/centro/${from}`);
/** Siguen funcionando y se llega desde su sitio, pero sin pestaña: el plan (desde «Tu semana»), la campana y el teleprompter (desde cada guion). */
const QUIET = new Set(SALE ? [] : ['/centro/plan', '/centro/avisos', '/centro/teleprompter']);
export type Module = { label: string; group: string; icon: string; to: string };

// Orden pedido por Dailin (2026-12-22): su cerebro y su equipo primero, y cada paso de crear como un puesto del equipo.
// Aquí están todas las pantallas (las usa el buscador). El menú enseña solo los puestos de HUBS.
const ALL: Module[] = [
  { group: 'Mi Centro', label: 'Hoy', to: '/centro', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z' },
  { group: 'Mi Centro', label: 'Notificaciones', to: '/centro/avisos', icon: 'M18 9a6 6 0 0 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9zM10 20a2.2 2.2 0 0 0 4 0' },
  { group: 'Mi Centro', label: 'Mi cerebro', to: '/centro/mi-marca', icon: 'M12 21s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.4-8 11-8 11z' },
  { group: 'Mi Centro', label: 'Mi ADN visual (estilo y fotos)', to: '/centro/adn', icon: 'M4 3h16v18H4zM4 14l5-5 5 5 2-2 4 4M15.5 8h.01' },
  { group: 'Mi Centro', label: 'Tu equipo', to: '/centro/equipo', icon: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.2a4 4 0 0 1 0 7.6M22 21v-2a4 4 0 0 0-3-3.9' },
  { group: 'Crear', label: 'Estratega', to: '/centro/estratega', icon: 'M3 21h18M6 17v-6M12 17V5M18 17v-9' },
  { group: 'Crear', label: 'Ideas', to: '/centro/ideas', icon: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z' },
  { group: 'Crear', label: 'Guiones', to: '/centro/guiones', icon: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z' },
  { group: 'Crear', label: 'Banco de ganchos', to: '/centro/ganchos', icon: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z' },
  { group: 'Crear', label: 'Editor de video', to: '/centro/montaje', icon: 'M2 6h6v12H2zM9 6h6v12H9zM16 6h6v12h-6z' },
  { group: 'Crear', label: 'Galería por temas', to: '/centro/galeria', icon: 'M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z' },
  { group: 'Crear', label: 'Mini tags', to: '/centro/tags', icon: 'M20 12 12 20l-9-9V3h8zM7.5 7.5h.01' },
  { group: 'Crear', label: 'Ordenar mis tomas', to: '/centro/biblioteca', icon: 'M2 4h20v16H2zM7 4v16M17 4v16M2 12h20' },
  { group: 'Crear', label: 'Carruseles y portadas', to: '/centro/portadas', icon: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
  { group: 'Crear', label: 'Card Studio (tarjetas e invitaciones)', to: '/centro/tarjetas', icon: 'M3 6h18v13H3zM3 7l9 7 9-7' },
  { group: 'Negocio', label: 'Mis productos (lo que vendes, lo gratis y tus links)', to: '/centro/productos', icon: 'M4 8h16l-1.5 13h-13zM8 8V6a4 4 0 0 1 8 0v2' },
  { group: 'Negocio', label: 'Vender Mi Centro', to: '/centro/venta', icon: 'M3 7h18v13H3zM3 7l2-4h14l2 4M12 11v6M9 14h6' },
  { group: 'Crear', label: 'Posts y carruseles', to: '/centro/reutilizar', icon: 'M4 4h7v10H4zM14 4h6v4h-6zM14 11h6v4h-6zM4 17h16v3H4z' },
  { group: 'Crear', label: 'Videos terminados', to: '/centro/terminados', icon: 'M3 5h18v14H3zM10 9l5 3-5 3z' },
  { group: 'Grabar y publicar', label: 'Mi agenda', to: '/centro/agenda', icon: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4' },
  { group: 'Grabar y publicar', label: 'Calendario', to: '/centro/calendario', icon: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18' },
  { group: 'Grabar y publicar', label: 'Plan del mes (estrategia)', to: '/centro/plan-del-mes', icon: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18M7 14h4M7 17h8' },
  { group: 'Grabar y publicar', label: 'Plan de la semana', to: '/centro/plan', icon: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18M8 15l2 2 4-4' },
  { group: 'Grabar y publicar', label: 'Sesión de grabación', to: '/centro/sesion', icon: 'M2 6h14v12H2zM16 10l6-3v10l-6-3M6 10h6M6 14h4' },
  { group: 'Grabar y publicar', label: 'Tablero de tomas (inspiración)', to: '/centro/tablero', icon: 'M3 3h5v8H3zM10 3h5v8h-5zM17 3h4v8h-4zM3 13h5v8H3zM10 13h5v8h-5zM17 13h4v8h-4z' },
  { group: 'Grabar y publicar', label: 'Grabar uno', to: '/centro/grabar', icon: 'M12 3a4 4 0 0 0-4 4v5a4 4 0 0 0 8 0V7a4 4 0 0 0-4-4zM5 11a7 7 0 0 0 14 0M12 18v3' },
  { group: 'Grabar y publicar', label: 'Teleprompter', to: '/centro/teleprompter', icon: 'M5 3l14 9-14 9z' },
  { group: 'Grabar y publicar', label: 'Publicaciones', to: '/centro/publicaciones', icon: 'M4 4h16v4H4zM4 10h16v4H4zM4 16h10v4H4z' },
  { group: 'Grabar y publicar', label: 'Resultados', to: '/centro/resultados', icon: 'M4 19V9M10 19V5M16 19v-7M22 19H2' },
  { group: 'Negocio', label: 'Solicitudes', to: '/centro/solicitudes', icon: 'M3 5h18v14H3zM3 7l9 6 9-6M18 3v4M16 5h4' },
  { group: 'Negocio', label: 'Marcas', to: '/centro/marcas', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
  { group: 'Negocio', label: 'Cuentas', to: '/centro/cuentas', icon: 'M4 4h16v16H4zM12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM7 18a5 5 0 0 1 10 0' },
  { group: 'Negocio', label: 'Ofertas', to: '/centro/ofertas', icon: 'M20 12 12 20l-9-9V3h8zM7.5 7.5h.01' },
  { group: 'Negocio', label: 'Oportunidades', to: '/centro/oportunidades', icon: 'M22 2 11 13M22 2l-7 20-4-9-9-4z' },
  { group: 'Negocio', label: 'Campañas', to: '/centro/campanas', icon: 'M2 7h20v13H2zM16 7V4H8v3' },
  { group: 'Negocio', label: 'Email Studio', to: '/centro/email', icon: 'M3 5h18v14H3zM3 7l9 6 9-6' },
  { group: 'Negocio', label: 'Cobros', to: '/centro/cobros', icon: 'M2 5h20v14H2zM2 10h20M6 15h4' },
  { group: 'Negocio', label: 'Cotizar', to: '/centro/cotizar', icon: 'M5 2h14v20H5zM8 6h8v4H8zM8 14h2M14 14h2M8 18h2M14 18h2' },
  { group: 'Negocio', label: 'Documentos (cotizaciones, facturas)', to: '/centro/documentos', icon: 'M6 2h9l5 5v15H6zM14 2v6h6M9 12h6M9 16h4M9 8h2' },
  { group: 'Negocio', label: 'Contratos', to: '/centro/contratos', icon: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6' },
  { group: 'Negocio', label: 'Servicios y precios', to: '/centro/tarifas', icon: 'M5 2h14v20H5zM8 6h8M8 11h2M14 11h2M8 15h2M14 15h2' },
  { group: 'Negocio', label: 'Ingresos y gastos', to: '/centro/finanzas', icon: 'M3 7h18v13H3zM3 7l2-4h14l2 4M16 13h2' },
  { group: 'Mi vitrina', label: 'Portafolio', to: '/centro/portafolio', icon: 'M3 3h18v18H3zM3 9h18M9 21V9' },
  { group: 'Mi vitrina', label: 'Visitas del portafolio', to: '/centro/visitas', icon: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z' },
  { group: 'Mi vitrina', label: 'Media Kit', to: '/centro/media-kit', icon: 'M3 5h18v14H3zM7 10h4M7 14h10' },
  { group: 'Mi vitrina', label: 'Mis links', to: '/centro/links', icon: 'M9 15l6-6M10 6l2-2a4 4 0 0 1 6 6l-2 2M14 18l-2 2a4 4 0 0 1-6-6l2-2' },
  { group: 'Mi vitrina', label: 'Planner gratis (correos)', to: '/centro/planner', icon: 'M5 3h14v18H5zM9 3v18M12 8h4M12 12h4' },
  { group: 'Mi vitrina', label: 'Series y piezas', to: '/centro/studio', icon: 'M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z' },
  { group: 'Mi vitrina', label: 'Archivo', to: '/centro/archivo', icon: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4' },
  { group: 'Mi vitrina', label: 'Series IA', to: '/centro/series-ia', icon: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z' },
  { group: 'Más', label: 'Bandeja', to: '/centro/bandeja', icon: 'M3 13l3-8h12l3 8v7H3zM3 13h5l1 3h6l1-3h5' },
  { group: 'Más', label: 'Idea a guion', to: '/centro/desarrollar', icon: 'M5 12h14M13 6l6 6-6 6' },
  { group: 'Más', label: 'Días de grabación', to: '/centro/grabacion', icon: 'M3 5h18v14H3zM3 10h18M8 5v14' },
  { group: 'Más', label: 'Edit room', to: '/centro/edicion', icon: 'M6 3v18M18 3v18M3 8h6M15 16h6M3 16h6M15 8h6' },
  { group: 'Más', label: 'Skills de edición', to: '/centro/skills', icon: 'M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.8 5.5 21l2-7.5L2 9h7z' },
  { group: 'Más', label: 'Recursos', to: '/centro/recursos', icon: 'M4 4h4v16H4zM10 4h4v16h-4zM16 5l4 1-3 14-4-1z' },
  { group: 'Más', label: 'Ajustes', to: '/centro/ajustes', icon: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6' },
];

export const MODULES: Module[] = SALE
  ? [...ALL.filter((m) => !OWN.has(m.to)), { group: 'Mi Centro', label: 'Conectar con Claude', to: '/centro/conectar', icon: 'M9 15l6-6M10 6l2-2a4 4 0 0 1 6 6l-2 2M14 18l-2 2a4 4 0 0 1-6-6l2-2' }, { group: 'Negocio', label: 'Contratos', to: '/centro/contratos/registro', icon: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6' }]
  : ALL.filter((m) => !isGone(m.to));

/** Un puesto del menú: varias pantallas que sirven para lo mismo, con pestañas arriba. */
export type Hub = { label: string; group: string; hint: string; tabs: { to: string; label: string; /** Es de este puesto, pero se llega desde adentro: no lleva pestaña. */ inner?: boolean }[] };
const c = (path: string, label: string) => ({ to: `/centro${path && `/${path}`}`, label });
// Reorganizado el 2027-01-01 («hay cosas que no sé dónde están»): los grupos siguen el orden en que trabaja y cada pestaña dice lo que es.
const HUBS_ALL: Hub[] = [
  { group: 'Cada día', label: 'Hoy', hint: 'Qué te toca y cuándo', tabs: [c('', 'Hoy'), c('agenda', 'Agenda'), c('calendario', 'Calendario'), c('plan-del-mes', 'Plan del mes'), c('plan', 'Plan de la semana'), c('avisos', 'Avisos')] },
  { group: 'Hacer un video', label: 'Ideas y guiones', hint: 'Lo que vas a grabar', tabs: [c('guiones', 'Guiones'), c('ideas', 'Ideas'), c('ganchos', 'Ganchos'), c('estratega', 'Estratega'), { ...c('bandeja', 'Bandeja'), inner: true }, { ...c('desarrollar', 'Idea a guion'), inner: true }] },
  { group: 'Hacer un video', label: 'Grabar', hint: 'Cámara, tomas y teleprompter', tabs: [c('grabar', 'Un video'), c('sesion', 'Varios seguidos'), c('tablero', 'Tablero de tomas'), c('teleprompter', 'Teleprompter'), c('grabacion', 'Días de grabación')] },
  { group: 'Hacer un video', label: 'Galería', hint: 'Los clips que subes', tabs: [c('galeria', 'Por tema'), c('biblioteca', 'Por proyecto'), c('tags', 'Mini tags')] },
  { group: 'Hacer un video', label: 'Editor de video', hint: 'Editar y ver lo terminado', tabs: [c('montaje', 'Montaje'), c('terminados', 'Videos terminados'), c('edicion', 'Cortar silencios'), c('skills', 'Estilos de edición')] },
  { group: 'Posts', label: 'Carruseles y portadas', hint: 'Diseñar tus imágenes', tabs: [c('reutilizar', 'Posts y carruseles'), c('portadas', 'Diseñar uno')] },
  { group: 'Posts', label: 'Publicar', hint: 'Lo que sale y cómo le va', tabs: [c('publicaciones', 'Publicaciones'), c('resultados', 'Resultados'), c('cuentas', 'Cuentas')] },
  { group: 'Posts', label: 'Series y piezas', hint: 'Todo lo que has hecho', tabs: [c('studio', 'Mis piezas'), c('series-ia', 'Series IA'), c('archivo', 'Archivo')] },
  { group: 'Negocio', label: 'Marcas', hint: 'Con quién trabajas', tabs: [c('marcas', 'Marcas'), c('ofertas', 'Ofertas'), c('solicitudes', 'Solicitudes'), c('oportunidades', 'Oportunidades'), c('campanas', 'Campañas'), c('email', 'Correos')] },
  { group: 'Negocio', label: 'Cobros', hint: 'Precios, facturas y contratos', tabs: [c('cobros', 'Cobros'), c('cotizar', 'Cotizar'), c('documentos', 'Documentos'), c('contratos', 'Contratos'), c('tarifas', 'Precios'), c('finanzas', 'Ingresos y gastos')] },
  { group: 'Negocio', label: 'Portafolio', hint: 'Lo que ven las marcas', tabs: [c('portafolio', 'Portafolio'), c('visitas', 'Visitas'), c('media-kit', 'Media Kit'), c('links', 'Mis links')] },
  { group: 'Negocio', label: 'Mis productos', hint: 'Lo que vendes, lo gratis y tus links', tabs: [c('productos', 'Todo'), c('venta', 'Mi Centro'), c('tarjetas', 'Card Studio'), c('planner', 'Planner gratis')] },
  { group: 'Yo', label: 'Mi cerebro', hint: 'Lo que tu equipo sabe de ti', tabs: [c('mi-marca', 'Mi cerebro'), c('adn', 'ADN visual'), c('recursos', 'Recursos')] },
  { group: 'Yo', label: 'Tu equipo', hint: 'Alma, Maya, Cleo, Nova y Vera', tabs: [c('equipo', 'Tu equipo')] },
  { group: 'Yo', label: 'Ajustes', hint: 'Tu cuenta y el estilo', tabs: [c('ajustes', 'Ajustes')] }
];
/** Para qué sirve cada pantalla, en una frase. Sale en el Menú, y el buscador también la lee. */
const WHAT: Record<string, string> = {
  ...(SALE ? {} : {
    'series-ia': 'The UGC Delusion y otras',
    productos: 'Lo que vendes, lo gratis, tus links y sus correos',
    tarjetas: 'Tarjetas e invitaciones', venta: 'Tu command center a la venta', planner: 'Quién lo pidió y sus correos',
    adn: 'Tus colores, tus fondos y las 12 fotos',
    skills: 'Técnicas y estilos que te gustan',
    cobros: 'Enviar una factura y cobrar',
    contratos: 'Hacer, firmar y revisar contratos'
  }),
  '': 'Lo que te toca ahora y tus carpetas', agenda: 'Qué grabas y publicas, día por día', calendario: 'Todas tus fechas', 'plan-del-mes': 'Tu estrategia y tu perfil antes de publicar', plan: 'Grabar, editar y publicar esta semana', avisos: 'Lo pendiente y las notificaciones',
  guiones: 'Lo que dices, las tomas y el caption', ideas: 'Lo que todavía no tiene guion', ganchos: 'Frases para empezar un video', estratega: 'Tus inspiraciones de Instagram y TikTok', bandeja: 'Lo que guardaste rápido', desarrollar: 'Convertir una idea en guion',
  grabar: 'La cámara con tu guion', sesion: 'Un video detrás de otro', tablero: 'Fotos de referencia para cada toma', teleprompter: 'Solo leer el guion', grabacion: 'Tus días de grabar',
  galeria: 'Todos tus clips', biblioteca: 'Ordenar tus tomas por video', tags: 'Tus etiquetas para poner encima',
  montaje: 'Editar: cortes, letras y sonidos', terminados: 'Los que ya exportaste', edicion: 'Quitar pausas de un clip hablado',
  reutilizar: 'El post y el carrusel de cada video', portadas: 'Una portada o un carrusel desde cero',
  publicaciones: 'Caption, portada y ganchos de cada post', resultados: 'Tus analíticas: seguidores, vistas y números', cuentas: 'Tus perfiles y los que abres para marcas',
  studio: 'Todos tus videos y posts por etapa', archivo: 'Lo que quitaste, por si lo quieres volver a usar',
  marcas: 'Una ficha por marca', ofertas: SALE ? 'Lo que te ofrecieron' : 'Donde aplicaste y lo que te ofrecieron', solicitudes: 'Quien te escribió por tu portafolio', oportunidades: 'Donde aplicaste', campanas: 'Los trabajos activos', email: 'Correos para marcas',
  cotizar: 'Calcular un precio rápido', documentos: 'Cotizaciones y facturas', 'contratos/registro': 'Tus contratos en PDF', tarifas: 'Tus servicios y precios', finanzas: 'Lo que entra y lo que gastas',
  portafolio: 'Cambiar tu página pública', visitas: 'Cuánta gente entró', 'media-kit': 'Tu hoja para marcas', links: 'Tu página de enlaces',
  'mi-marca': 'Tu voz, tus límites y tu estrategia', recursos: 'Notas, enlaces y versiones anteriores',
  equipo: 'Pedirles algo y aprobar lo que hacen', conectar: 'Conectar tu propio Claude', ajustes: 'Nombre, estilo del Centro y movimiento'
};
export const whatOf = (to: string) => WHAT[to.replace(/^\/centro\/?/, '')] ?? '';
/** En la edición que se vende: sin lo de Dailin, con «Conectar con Claude» y los contratos en PDF. */
export const HUBS: Hub[] = SALE
  ? HUBS_ALL.map((h) => ({
    ...h, hint: h.label === 'Series y piezas' ? 'Todas tus piezas por etapa' : h.hint,
    tabs: [...h.tabs.filter((t) => !OWN.has(t.to)), ...(h.label === 'Tu equipo' ? [c('conectar', 'Conectar con Claude')] : h.label === 'Cobros' ? [c('contratos/registro', 'Contratos')] : [])]
  })).filter((h) => h.tabs.length > 0)
  : HUBS_ALL.map((h) => ({ ...h, tabs: h.tabs.filter((t) => !isGone(t.to)).map((t) => (QUIET.has(t.to) ? { ...t, inner: true } : t)) }));
const inside = (path: string, to: string) => path === to || (to !== '/centro' && path.startsWith(`${to}/`));
/** El puesto al que pertenece una pantalla, también si es una pantalla de adentro («Documentos › una factura»). */
export const hubOf = (path: string) => HUBS.find((h) => h.tabs.some((t) => inside(path, t.to)));
export const iconOf = (h: Hub) => MODULES.find((m) => m.to === h.tabs[0].to)?.icon ?? '';
