import { CrudPage, type CrudConfig, type Row } from '../components/CrudPage';

/** Lo que sirve hoy, las ideas de otras cuentas y lo viejo van separados. Los pedidos de cambio y los ganchos viven en su pantalla. */
function groupOf(r: Row): string {
  const tags = Array.isArray(r.tags) ? (r.tags as string[]) : [];
  if (tags.includes('cambio-post') || tags.includes('gancho')) return '';
  if (/^(versión anterior|respaldo)\b/i.test(String(r.title ?? '')) || tags.includes('version-anterior') || tags.includes('respaldo')) return 'viejo';
  return tags.includes('inspiracion') || tags.includes('referencia') ? 'ideas' : 'hoy';
}

const resources: CrudConfig = {
  table: 'resources',
  title: 'Recursos',
  lead: 'Tus enlaces, notas, plantillas, música, fuentes y LUTs en un solo lugar. Las skills de edición tienen su propio lugar en Producir.',
  newLabel: '+ Nuevo',
  empty: 'Aún no tienes recursos. Guarda el primero.',
  order: { column: 'created_at', ascending: false },
  fields: [
    { key: 'title', label: 'Título', type: 'text', required: true },
    {
      key: 'kind',
      label: 'Tipo',
      type: 'select',
      defaultValue: 'link',
      required: true,
      options: [['link', 'Enlace'], ['note', 'Nota'], ['template', 'Plantilla'], ['music', 'Música'], ['font', 'Fuente'], ['lut', 'LUT de color'], ['file', 'Archivo']]
    },
    { key: 'url', label: 'Enlace', type: 'text' },
    { key: 'body', label: 'Notas', type: 'textarea' }
  ],
  tight: true,
  search: true,
  filter: { key: 'tags', of: groupOf, options: [['hoy', 'Para usar'], ['ideas', 'Inspiración'], ['viejo', 'Versiones anteriores']] },
  fold: 'body',
  linkKey: 'url',
  show: ['kind']
};

export function Resources() {
  return <CrudPage cfg={resources} />;
}
