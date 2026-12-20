// Definición declarativa de módulos: cada uno lee/escribe una tabla real de Supabase.
const opt = (...pairs) => pairs.map(([v, l]) => ({ v, l }));

export const NAV = [
  { group: 'General', items: [
    { key: 'overview', label: 'Overview', icon: 'home' },
    { key: 'calendar_items', label: 'Calendario', icon: 'cal' },
  ]},
  { group: 'Negocio', items: [
    { key: 'brands', label: 'Brand CRM', icon: 'users' },
    { key: 'opportunities', label: 'Oportunidades', icon: 'send' },
    { key: 'campaigns', label: 'Campañas', icon: 'brief' },
    { key: 'contracts', label: 'Contratos', icon: 'doc' },
    { key: 'rates', label: 'Tarifas', icon: 'calc' },
    { key: 'transactions', label: 'Ingresos y gastos', icon: 'wallet' },
  ]},
  { group: 'Crear', items: [
    { key: 'content_ideas', label: 'Ideas', icon: 'bulb' },
    { key: 'scripts', label: 'Hooks y guiones', icon: 'pen' },
    { key: 'teleprompter', label: 'Teleprompter', icon: 'play' },
    { key: 'email_templates', label: 'Plantillas de email', icon: 'mail' },
    { key: 'email_drafts', label: 'Borradores', icon: 'mail' },
  ]},
  { group: 'Studio', items: [
    { key: 'studio', label: 'Video y Foto', icon: 'film' },
    { key: 'portfolio', label: 'Portfolio', icon: 'grid' },
  ]},
  { group: 'Sistema', items: [
    { key: 'resources', label: 'Recursos', icon: 'books' },
    { key: 'resources_skills', label: 'Skills', icon: 'spark' },
    { key: 'automations', label: 'Automatizaciones', icon: 'bolt' },
    { key: 'settings', label: 'Ajustes', icon: 'gear' },
  ]},
];
export const TABS = [
  { key: 'overview', label: 'Inicio', icon: 'home' },
  { key: 'content_ideas', label: 'Ideas', icon: 'bulb' },
  { key: 'brands', label: 'Marcas', icon: 'users' },
  { key: 'calendar_items', label: 'Agenda', icon: 'cal' },
  { key: 'menu', label: 'Más', icon: 'more' },
];

const CUR = opt(['USD', 'USD'], ['EUR', 'EUR'], ['MXN', 'MXN'], ['COP', 'COP']);

export const CRUD = {
  brands: {
    table: 'brands', title: 'Brand CRM', singular: 'marca', order: ['updated_at', false],
    titleField: 'name', meta: ['stage', 'category'], statusKey: 'stage',
    empty: ['Aún no hay marcas', 'Registra la primera marca con la que quieras colaborar. Después podrás añadir contactos, conversaciones y oportunidades.'],
    fields: [
      { k: 'name', l: 'Nombre', t: 'text', req: true },
      { k: 'stage', l: 'Etapa', t: 'select', def: 'prospect', o: opt(['prospect', 'Prospecto'], ['contacted', 'Contactada'], ['negotiating', 'Negociando'], ['active', 'Activa'], ['paused', 'Pausada'], ['closed', 'Cerrada']) },
      { k: 'category', l: 'Categoría', t: 'text' },
      { k: 'website', l: 'Sitio web', t: 'url' },
      { k: 'instagram', l: 'Instagram', t: 'text' },
      { k: 'tiktok', l: 'TikTok', t: 'text' },
      { k: 'notes', l: 'Notas', t: 'textarea' },
    ],
    links: (r) => [
      { label: 'Contactos', to: `brand_contacts?brand_id=${r.id}` },
      { label: 'Conversaciones', to: `interactions?brand_id=${r.id}` },
      { label: 'Oportunidades', to: `opportunities?brand_id=${r.id}` },
    ],
  },
  brand_contacts: {
    table: 'brand_contacts', title: 'Contactos', singular: 'contacto', order: ['created_at', false], parent: 'brands', fk: 'brand_id',
    titleField: 'full_name', meta: ['role', 'email'],
    empty: ['Sin contactos', 'Guarda aquí a las personas con quienes hablas en esta marca.'],
    fields: [
      { k: 'full_name', l: 'Nombre completo', t: 'text', req: true },
      { k: 'role', l: 'Cargo', t: 'text' },
      { k: 'email', l: 'Correo', t: 'email' },
      { k: 'phone', l: 'Teléfono', t: 'text' },
      { k: 'notes', l: 'Notas', t: 'textarea' },
    ],
  },
  interactions: {
    table: 'interactions', title: 'Conversaciones', singular: 'conversación', order: ['happened_at', false], parent: 'brands', fk: 'brand_id',
    titleField: 'summary', meta: ['kind', 'happened_at', 'follow_up_at'],
    empty: ['Sin conversaciones', 'Registra correos, DMs o llamadas para no perder el hilo y programar seguimientos.'],
    fields: [
      { k: 'summary', l: 'Resumen', t: 'textarea', req: true },
      { k: 'kind', l: 'Tipo', t: 'select', def: 'note', o: opt(['note', 'Nota'], ['email', 'Email'], ['dm', 'DM'], ['call', 'Llamada'], ['meeting', 'Reunión']) },
      { k: 'happened_at', l: 'Cuándo', t: 'datetime', defNow: true },
      { k: 'follow_up_at', l: 'Seguimiento', t: 'datetime' },
    ],
  },
  opportunities: {
    table: 'opportunities', title: 'Oportunidades', singular: 'oportunidad', order: ['updated_at', false],
    titleField: 'title', meta: ['status', 'brand_id', 'deadline'], statusKey: 'status',
    empty: ['Sin oportunidades', 'Guarda cada convocatoria o campaña a la que quieras postularte y sigue su estado.'],
    fields: [
      { k: 'title', l: 'Título', t: 'text', req: true },
      { k: 'brand_id', l: 'Marca', t: 'fk', fk: { table: 'brands', label: 'name' } },
      { k: 'status', l: 'Estado', t: 'select', def: 'found', o: opt(['found', 'Encontrada'], ['applied', 'Postulada'], ['replied', 'Respondieron'], ['accepted', 'Aceptada'], ['rejected', 'Rechazada'], ['expired', 'Vencida']) },
      { k: 'source', l: 'Dónde la encontraste', t: 'text' },
      { k: 'url', l: 'Enlace', t: 'url' },
      { k: 'deadline', l: 'Fecha límite', t: 'date' },
      { k: 'offered_rate', l: 'Tarifa ofrecida', t: 'number' },
      { k: 'currency', l: 'Moneda', t: 'select', def: 'USD', o: CUR },
      { k: 'notes', l: 'Notas', t: 'textarea' },
    ],
  },
  campaigns: {
    table: 'campaigns', title: 'Campañas', singular: 'campaña', order: ['updated_at', false],
    titleField: 'title', meta: ['status', 'brand_id', 'due_on'], statusKey: 'status',
    empty: ['Sin campañas', 'Crea una campaña cuando una marca te confirme un trabajo. Ahí van entregables, fechas y pago.'],
    fields: [
      { k: 'title', l: 'Título', t: 'text', req: true },
      { k: 'brand_id', l: 'Marca', t: 'fk', fk: { table: 'brands', label: 'name' } },
      { k: 'status', l: 'Estado', t: 'select', def: 'planning', o: opt(['planning', 'Planificación'], ['in_production', 'En producción'], ['review', 'En revisión'], ['delivered', 'Entregada'], ['paid', 'Pagada'], ['cancelled', 'Cancelada']) },
      { k: 'starts_on', l: 'Inicio', t: 'date' },
      { k: 'due_on', l: 'Entrega', t: 'date' },
      { k: 'fee', l: 'Pago acordado', t: 'number' },
      { k: 'currency', l: 'Moneda', t: 'select', def: 'USD', o: CUR },
      { k: 'brief', l: 'Brief', t: 'textarea' },
    ],
    links: (r) => [{ label: 'Entregables', to: `deliverables?campaign_id=${r.id}` }],
  },
  deliverables: {
    table: 'deliverables', title: 'Entregables', singular: 'entregable', order: ['due_on', true], parent: 'campaigns', fk: 'campaign_id',
    titleField: 'title', meta: ['status', 'format', 'due_on'], statusKey: 'status',
    empty: ['Sin entregables', 'Añade cada video o foto que debes entregar en esta campaña.'],
    fields: [
      { k: 'title', l: 'Entregable', t: 'text', req: true },
      { k: 'format', l: 'Formato', t: 'text' },
      { k: 'status', l: 'Estado', t: 'select', def: 'todo', o: opt(['todo', 'Pendiente'], ['scripting', 'Guion'], ['filming', 'Grabación'], ['editing', 'Edición'], ['review', 'Revisión'], ['approved', 'Aprobado'], ['delivered', 'Entregado']) },
      { k: 'due_on', l: 'Fecha de entrega', t: 'date' },
      { k: 'usage_rights', l: 'Derechos de uso', t: 'text' },
    ],
  },
  contracts: {
    table: 'contracts', title: 'Contratos', singular: 'contrato', order: ['updated_at', false],
    titleField: 'title', meta: ['status', 'brand_id', 'signed_on'], statusKey: 'status',
    empty: ['Sin contratos', 'Lleva aquí el estado de cada contrato y sus términos de uso.'],
    fields: [
      { k: 'title', l: 'Título', t: 'text', req: true },
      { k: 'brand_id', l: 'Marca', t: 'fk', fk: { table: 'brands', label: 'name' } },
      { k: 'campaign_id', l: 'Campaña', t: 'fk', fk: { table: 'campaigns', label: 'title' } },
      { k: 'status', l: 'Estado', t: 'select', def: 'draft', o: opt(['draft', 'Borrador'], ['sent', 'Enviado'], ['signed', 'Firmado'], ['expired', 'Vencido']) },
      { k: 'signed_on', l: 'Firmado el', t: 'date' },
      { k: 'usage_terms', l: 'Términos de uso', t: 'textarea' },
    ],
  },
  content_ideas: {
    table: 'content_ideas', title: 'Ideas de contenido', singular: 'idea', order: ['created_at', false],
    titleField: 'title', meta: ['status', 'platform', 'pillar'], statusKey: 'status',
    empty: ['Sin ideas todavía', 'Anota cada idea apenas se te ocurra. Luego la conviertes en guion y la agendas.'],
    fields: [
      { k: 'title', l: 'Idea', t: 'text', req: true },
      { k: 'body', l: 'Detalle', t: 'textarea' },
      { k: 'status', l: 'Estado', t: 'select', def: 'idea', o: opt(['idea', 'Idea'], ['scripted', 'Con guion'], ['filmed', 'Grabada'], ['edited', 'Editada'], ['published', 'Publicada'], ['archived', 'Archivada']) },
      { k: 'platform', l: 'Plataforma', t: 'text' },
      { k: 'pillar', l: 'Pilar de contenido', t: 'text' },
      { k: 'tags', l: 'Etiquetas (separadas por coma)', t: 'tags' },
    ],
    links: (r) => [{ label: 'Crear guion', to: `scripts?idea_id=${r.id}&new=1` }],
  },
  scripts: {
    table: 'scripts', title: 'Hooks y guiones', singular: 'guion', order: ['updated_at', false],
    titleField: 'title', meta: ['language', 'hook'],
    empty: ['Sin guiones', 'Escribe el hook, el cuerpo y el CTA. Luego lo lees en el teleprompter.'],
    fields: [
      { k: 'title', l: 'Título', t: 'text', req: true },
      { k: 'hook', l: 'Hook (primeros 3 segundos)', t: 'textarea' },
      { k: 'body', l: 'Guion', t: 'textarea', tall: true },
      { k: 'cta', l: 'CTA', t: 'text' },
      { k: 'language', l: 'Idioma', t: 'select', def: 'es', o: opt(['es', 'Español'], ['en', 'English']) },
      { k: 'idea_id', l: 'Idea de origen', t: 'fk', fk: { table: 'content_ideas', label: 'title' } },
      { k: 'campaign_id', l: 'Campaña', t: 'fk', fk: { table: 'campaigns', label: 'title' } },
    ],
    links: (r) => [{ label: 'Abrir en teleprompter', to: `teleprompter?id=${r.id}` }],
  },
  email_templates: {
    table: 'email_templates', title: 'Plantillas de email', singular: 'plantilla', order: ['updated_at', false],
    titleField: 'name', meta: ['language', 'purpose'],
    empty: ['Sin plantillas', 'Guarda tus correos frecuentes (presentación, seguimiento, tarifas) para reutilizarlos.'],
    fields: [
      { k: 'name', l: 'Nombre', t: 'text', req: true },
      { k: 'purpose', l: 'Para qué sirve', t: 'text' },
      { k: 'language', l: 'Idioma', t: 'select', def: 'en', o: opt(['en', 'English'], ['es', 'Español']) },
      { k: 'subject', l: 'Asunto', t: 'text' },
      { k: 'body', l: 'Mensaje', t: 'textarea', tall: true },
    ],
    links: (r) => [{ label: 'Crear borrador', to: `email_drafts?template_id=${r.id}&new=1` }],
    onNewFrom: null,
  },
  email_drafts: {
    table: 'email_drafts', title: 'Borradores de email', singular: 'borrador', order: ['updated_at', false],
    titleField: 'subject', meta: ['status', 'to_email'], statusKey: 'status',
    empty: ['Sin borradores', 'Prepara un correo para una marca y envíalo desde tu app de correo con un toque.'],
    fields: [
      { k: 'subject', l: 'Asunto', t: 'text', req: true },
      { k: 'to_email', l: 'Para', t: 'email' },
      { k: 'brand_id', l: 'Marca', t: 'fk', fk: { table: 'brands', label: 'name' } },
      { k: 'body', l: 'Mensaje', t: 'textarea', tall: true },
      { k: 'status', l: 'Estado', t: 'select', def: 'draft', o: opt(['draft', 'Borrador'], ['ready', 'Listo'], ['sent', 'Enviado']) },
      { k: 'template_id', l: 'Plantilla', t: 'fk', fk: { table: 'email_templates', label: 'name' } },
    ],
    actions: (r) => [
      { label: 'Abrir en correo', href: `mailto:${encodeURIComponent(r.to_email || '')}?subject=${encodeURIComponent(r.subject || '')}&body=${encodeURIComponent(r.body || '')}` },
      { label: 'Copiar mensaje', copy: r.body || '' },
    ],
  },
  transactions: {
    table: 'transactions', title: 'Ingresos y gastos', singular: 'movimiento', order: ['occurred_on', false],
    titleField: 'description', titleFallback: 'category', meta: ['kind', 'amount', 'status', 'occurred_on'], statusKey: 'kind',
    empty: ['Sin movimientos', 'Registra cada pago recibido y cada gasto. Aquí verás cuánto has ganado y cuánto te deben.'],
    summary: 'finance',
    fields: [
      { k: 'kind', l: 'Tipo', t: 'select', def: 'income', o: opt(['income', 'Ingreso'], ['expense', 'Gasto']) },
      { k: 'amount', l: 'Monto', t: 'number', req: true },
      { k: 'currency', l: 'Moneda', t: 'select', def: 'USD', o: CUR },
      { k: 'status', l: 'Estado', t: 'select', def: 'paid', o: opt(['paid', 'Pagado'], ['pending', 'Pendiente']) },
      { k: 'occurred_on', l: 'Fecha', t: 'date', defToday: true, req: true },
      { k: 'description', l: 'Descripción', t: 'text' },
      { k: 'category', l: 'Categoría', t: 'text' },
      { k: 'brand_id', l: 'Marca', t: 'fk', fk: { table: 'brands', label: 'name' } },
      { k: 'campaign_id', l: 'Campaña', t: 'fk', fk: { table: 'campaigns', label: 'title' } },
    ],
  },
  resources: {
    table: 'resources', title: 'Recursos', singular: 'recurso', order: ['created_at', false],
    titleField: 'title', meta: ['kind'], statusKey: 'kind',
    empty: ['Sin recursos', 'Guarda enlaces, música con licencia, fuentes, LUTs y plantillas que usas al crear.'],
    fields: [
      { k: 'title', l: 'Título', t: 'text', req: true },
      { k: 'kind', l: 'Tipo', t: 'select', def: 'link', o: opt(['link', 'Enlace'], ['note', 'Nota'], ['template', 'Plantilla'], ['music', 'Música'], ['font', 'Fuente'], ['lut', 'LUT'], ['file', 'Archivo']) },
      { k: 'url', l: 'Enlace', t: 'url' },
      { k: 'body', l: 'Notas', t: 'textarea' },
      { k: 'tags', l: 'Etiquetas (separadas por coma)', t: 'tags' },
    ],
  },
  resources_skills: {
    table: 'resources_skills', title: 'Skills de edición', singular: 'skill', order: ['name', true],
    titleField: 'name', meta: ['category', 'description'],
    empty: ['Biblioteca vacía', 'Importa los 13 Skills de edición que ya están en el repositorio con el botón de arriba.'],
    importSkills: true,
    fields: [
      { k: 'name', l: 'Nombre', t: 'text', req: true },
      { k: 'slug', l: 'Identificador', t: 'text', req: true },
      { k: 'category', l: 'Categoría', t: 'text', def: 'video-editing' },
      { k: 'description', l: 'Descripción', t: 'textarea' },
      { k: 'content_md', l: 'Contenido (Markdown)', t: 'textarea', tall: true, req: true },
      { k: 'tools_required', l: 'Herramientas requeridas (coma)', t: 'tags' },
    ],
  },
  automations: {
    table: 'automations', title: 'Automatizaciones', singular: 'automatización', order: ['created_at', false],
    titleField: 'name', meta: ['enabled', 'make_scenario_id'],
    empty: ['Sin automatizaciones', 'Aquí registrarás cada escenario de Make conectado. Todavía no hay ninguno creado.'],
    fields: [
      { k: 'name', l: 'Nombre', t: 'text', req: true },
      { k: 'description', l: 'Qué hace', t: 'textarea' },
      { k: 'make_scenario_id', l: 'ID del escenario en Make', t: 'text' },
      { k: 'webhook_path', l: 'Ruta del webhook', t: 'text' },
      { k: 'enabled', l: 'Activa', t: 'checkbox' },
    ],
  },
  calendar_items: {
    table: 'calendar_items', title: 'Calendario editorial', singular: 'evento', order: ['starts_at', true],
    titleField: 'title', meta: ['kind', 'starts_at'], custom: 'calendar',
    empty: ['Nada agendado', 'Programa un rodaje, una edición, una publicación o un seguimiento.'],
    fields: [
      { k: 'title', l: 'Título', t: 'text', req: true },
      { k: 'kind', l: 'Tipo', t: 'select', def: 'post', o: opt(['post', 'Publicación'], ['shoot', 'Rodaje'], ['edit', 'Edición'], ['deadline', 'Entrega'], ['follow_up', 'Seguimiento'], ['other', 'Otro']) },
      { k: 'starts_at', l: 'Inicio', t: 'datetime', req: true, defNow: true },
      { k: 'ends_at', l: 'Fin', t: 'datetime' },
      { k: 'idea_id', l: 'Idea', t: 'fk', fk: { table: 'content_ideas', label: 'title' } },
      { k: 'campaign_id', l: 'Campaña', t: 'fk', fk: { table: 'campaigns', label: 'title' } },
      { k: 'done', l: 'Hecho', t: 'checkbox' },
      { k: 'notes', l: 'Notas', t: 'textarea' },
    ],
  },
  portfolio_items: {
    table: 'portfolio_items', title: 'Piezas del portfolio', singular: 'pieza', order: ['sort_order', true], parent: null,
    titleField: 'title', meta: ['is_published', 'brand_name', 'category'],
    empty: ['Sin piezas', 'Sube tus mejores trabajos reales. Solo se muestran públicamente los que marques como publicados.'],
    fields: [
      { k: 'title', l: 'Título', t: 'text', req: true },
      { k: 'cover_asset_id', l: 'Imagen o video de portada', t: 'asset' },
      { k: 'brand_name', l: 'Marca (texto público)', t: 'text' },
      { k: 'category', l: 'Categoría', t: 'text' },
      { k: 'description', l: 'Descripción', t: 'textarea' },
      { k: 'sort_order', l: 'Orden', t: 'number', def: 0 },
      { k: 'is_published', l: 'Publicada', t: 'checkbox' },
    ],
  },
};

export const LABELS = Object.fromEntries(
  Object.values(CRUD).flatMap((m) => m.fields.filter((f) => f.o).map((f) => [m.table + '.' + f.k, Object.fromEntries(f.o.map((o) => [o.v, o.l]))]))
);
export const SKILL_SLUGS = [
  'dc-animate-edit', 'dc-animation-styles', 'dc-facecammaxxing', 'dc-frontend-design', 'dc-glass-edit', 'dc-herk-edit-kit',
  'dc-hyperframes', 'dc-motion-studio', 'dc-remotion', 'dc-split-card', 'dc-split-journal', 'dc-theme-factory', 'video-editing',
];
