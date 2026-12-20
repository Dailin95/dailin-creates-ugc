import { CrudPage, type CrudConfig } from '../components/CrudPage';

const CUR = [['USD', 'USD'], ['EUR', 'EUR'], ['MXN', 'MXN']] as const;

const opportunities: CrudConfig = {
  table: 'opportunities',
  title: 'Oportunidades',
  lead: 'Postulaciones UGC: dónde aplicaste y en qué va cada una.',
  newLabel: 'Nueva oportunidad',
  empty: 'Aún no tienes oportunidades. Agrega la primera.',
  order: { column: 'created_at', ascending: false },
  statusKey: 'status',
  statusOptions: [['found', 'Encontrada'], ['applied', 'Postulada'], ['replied', 'Respondió'], ['accepted', 'Aceptada'], ['rejected', 'Rechazada'], ['expired', 'Vencida']],
  fields: [
    { key: 'title', label: 'Título', type: 'text', required: true },
    { key: 'brand_id', label: 'Marca', type: 'brand' },
    { key: 'source', label: 'Fuente (dónde la viste)', type: 'text' },
    { key: 'url', label: 'Enlace', type: 'text' },
    { key: 'deadline', label: 'Fecha límite', type: 'date' },
    { key: 'offered_rate', label: 'Tarifa ofrecida', type: 'number' },
    { key: 'currency', label: 'Moneda', type: 'select', options: CUR, defaultValue: 'USD', required: true },
    { key: 'notes', label: 'Notas', type: 'textarea' }
  ],
  show: ['brand_id', 'source', 'url', 'deadline', 'offered_rate', 'notes']
};

const campaigns: CrudConfig = {
  table: 'campaigns',
  title: 'Campañas',
  lead: 'Colaboraciones en curso, fechas de entrega y pago.',
  newLabel: 'Nueva campaña',
  empty: 'Aún no tienes campañas. Crea una cuando aceptes una colaboración.',
  order: { column: 'created_at', ascending: false },
  statusKey: 'status',
  statusOptions: [['planning', 'Planeación'], ['in_production', 'En producción'], ['review', 'En revisión'], ['delivered', 'Entregada'], ['paid', 'Pagada'], ['cancelled', 'Cancelada']],
  fields: [
    { key: 'title', label: 'Título', type: 'text', required: true },
    { key: 'brand_id', label: 'Marca', type: 'brand' },
    { key: 'brief', label: 'Brief', type: 'textarea' },
    { key: 'starts_on', label: 'Inicio', type: 'date' },
    { key: 'due_on', label: 'Entrega', type: 'date' },
    { key: 'fee', label: 'Pago acordado', type: 'number' },
    { key: 'currency', label: 'Moneda', type: 'select', options: CUR, defaultValue: 'USD', required: true }
  ],
  show: ['brand_id', 'starts_on', 'due_on', 'fee', 'brief']
};

const ideas: CrudConfig = {
  table: 'content_ideas',
  title: 'Ideas de contenido',
  lead: 'Todo lo que quieres grabar, en un solo lugar.',
  newLabel: 'Nueva idea',
  empty: 'Aún no tienes ideas. Anota la primera.',
  order: { column: 'created_at', ascending: false },
  statusKey: 'status',
  statusOptions: [['idea', 'Idea'], ['scripted', 'Con guion'], ['filmed', 'Grabada'], ['edited', 'Editada'], ['published', 'Publicada'], ['archived', 'Archivada']],
  fields: [
    { key: 'title', label: 'Idea', type: 'text', required: true },
    { key: 'body', label: 'Detalle', type: 'textarea' },
    { key: 'pillar', label: 'Pilar', type: 'text' },
    { key: 'platform', label: 'Plataforma', type: 'text' }
  ],
  show: ['pillar', 'platform', 'body']
};

const calendar: CrudConfig = {
  table: 'calendar_items',
  title: 'Calendario editorial',
  lead: 'Publicaciones, grabaciones, ediciones y entregas por fecha.',
  newLabel: 'Nuevo evento',
  empty: 'Tu calendario está vacío. Agrega el primer evento.',
  order: { column: 'starts_at', ascending: true },
  doneKey: 'done',
  fields: [
    { key: 'title', label: 'Título', type: 'text', required: true },
    { key: 'kind', label: 'Tipo', type: 'select', required: true, defaultValue: 'post', options: [['post', 'Publicación'], ['shoot', 'Grabación'], ['edit', 'Edición'], ['deadline', 'Entrega'], ['follow_up', 'Seguimiento'], ['other', 'Otro']] },
    { key: 'starts_at', label: 'Fecha y hora', type: 'datetime', required: true },
    { key: 'notes', label: 'Notas', type: 'textarea' }
  ],
  show: ['kind', 'starts_at', 'notes']
};

const GUION = `CONCEPTO Y OBJETIVO:

TOMAS (en orden, una por línea):
1.
2.
3.

DÓNDE PONER EL TELÉFONO / ENCUADRE / LUZ:

PRODUCTO, ROPA Y ACCESORIOS:

TEXTO EN PANTALLA:

EDICIÓN:

DURACIÓN RECOMENDADA:`;

const scripts: CrudConfig = {
  table: 'scripts',
  title: 'Hooks y guiones',
  lead: 'Cada video listo para grabar por fragmentos: hook, tomas, cámara, texto y edición.',
  newLabel: 'Nuevo guion',
  empty: 'Aún no tienes guiones. Crea el primero.',
  order: { column: 'created_at', ascending: false },
  fields: [
    { key: 'title', label: 'Título del video', type: 'text', required: true },
    { key: 'hook', label: 'Hook exacto', type: 'textarea' },
    { key: 'body', label: 'Guion y plan de grabación', type: 'textarea', required: true, defaultValue: GUION },
    { key: 'cta', label: 'Caption y CTA', type: 'textarea' },
    { key: 'language', label: 'Idioma', type: 'select', required: true, defaultValue: 'es', options: [['es', 'Español'], ['en', 'English']] }
  ],
  show: ['hook', 'language', 'body', 'cta']
};

const contracts: CrudConfig = {
  table: 'contracts',
  title: 'Contratos y entregables',
  lead: 'Estado de cada contrato y qué derechos de uso aceptaste. No subas aquí datos bancarios.',
  newLabel: 'Nuevo contrato',
  empty: 'Aún no tienes contratos.',
  order: { column: 'created_at', ascending: false },
  statusKey: 'status',
  statusOptions: [['draft', 'Borrador'], ['sent', 'Enviado'], ['signed', 'Firmado'], ['expired', 'Vencido']],
  fields: [
    { key: 'title', label: 'Título', type: 'text', required: true },
    { key: 'brand_id', label: 'Marca', type: 'brand' },
    { key: 'signed_on', label: 'Fecha de firma', type: 'date' },
    { key: 'usage_terms', label: 'Derechos de uso (dónde, cuánto tiempo)', type: 'textarea' }
  ],
  show: ['brand_id', 'signed_on', 'usage_terms']
};

const rates: CrudConfig = {
  table: 'rate_cards',
  title: 'Tarifas',
  lead: 'Tus precios base por tipo de entrega. Los tuyos, no inventados.',
  newLabel: 'Nueva tarifa',
  empty: 'Aún no tienes tarifas. Agrega la primera cuando decidas tu precio.',
  titleKey: 'name',
  order: { column: 'created_at', ascending: false },
  fields: [
    { key: 'name', label: 'Nombre (ej. 1 video de 30 s)', type: 'text', required: true },
    { key: 'base_rate', label: 'Precio base', type: 'number' },
    { key: 'currency', label: 'Moneda', type: 'select', options: CUR, defaultValue: 'USD', required: true }
  ],
  show: ['base_rate', 'currency']
};

const money: CrudConfig = {
  table: 'transactions',
  title: 'Ingresos y gastos',
  lead: 'Lo que entra y lo que sale de Dailin Creates, solo de este negocio.',
  newLabel: 'Nuevo movimiento',
  empty: 'Aún no hay movimientos.',
  titleKey: 'description',
  order: { column: 'occurred_on', ascending: false },
  statusKey: 'status',
  statusOptions: [['pending', 'Pendiente'], ['paid', 'Pagado']],
  fields: [
    { key: 'description', label: 'Descripción', type: 'text', required: true },
    { key: 'kind', label: 'Tipo', type: 'select', required: true, defaultValue: 'income', options: [['income', 'Ingreso'], ['expense', 'Gasto']] },
    { key: 'amount', label: 'Monto', type: 'number', required: true },
    { key: 'currency', label: 'Moneda', type: 'select', options: CUR, defaultValue: 'USD', required: true },
    { key: 'category', label: 'Categoría', type: 'text' },
    { key: 'occurred_on', label: 'Fecha', type: 'date', required: true, defaultValue: new Date().toISOString().slice(0, 10) },
    { key: 'brand_id', label: 'Marca', type: 'brand' }
  ],
  show: ['kind', 'amount', 'currency', 'category', 'occurred_on', 'brand_id']
};

export const Scripts = () => <CrudPage cfg={scripts} />;
export const Contracts = () => <CrudPage cfg={contracts} />;
export const Rates = () => <CrudPage cfg={rates} />;
export const Money = () => <CrudPage cfg={money} />;
export const Opportunities = () => <CrudPage cfg={opportunities} />;
export const Campaigns = () => <CrudPage cfg={campaigns} />;
export const Ideas = () => <CrudPage cfg={ideas} />;
export const CalendarPage = () => <CrudPage cfg={calendar} />;
