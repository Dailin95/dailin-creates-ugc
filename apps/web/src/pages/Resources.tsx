import { CrudPage, type CrudConfig } from '../components/CrudPage';

const resources: CrudConfig = {
  table: 'resources',
  title: 'Recursos',
  lead: 'Tus enlaces, notas, plantillas, música, fuentes y LUTs en un solo lugar. Las skills de edición tienen su propio lugar en Producir.',
  newLabel: 'Nuevo recurso',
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
  show: ['kind', 'url', 'body']
};

export function Resources() {
  return <CrudPage cfg={resources} />;
}
