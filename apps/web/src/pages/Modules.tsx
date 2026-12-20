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

export const Opportunities = () => <CrudPage cfg={opportunities} />;
export const Campaigns = () => <CrudPage cfg={campaigns} />;
export const Ideas = () => <CrudPage cfg={ideas} />;
export const CalendarPage = () => <CrudPage cfg={calendar} />;
