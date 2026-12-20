export type Module = { label: string; group: string; icon: string; to?: string };

// `to` solo existe cuando el módulo ya funciona de verdad. Sin `to` se muestra como "Pronto".
export const MODULES: Module[] = [
  { group: 'General', label: 'Inicio', to: '/centro', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z' },
  { group: 'General', label: 'Calendario editorial', to: '/centro/calendario', icon: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18' },
  { group: 'Negocio', label: 'Marcas', to: '/centro/marcas', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
  { group: 'Negocio', label: 'Oportunidades', to: '/centro/oportunidades', icon: 'M22 2 11 13M22 2l-7 20-4-9-9-4z' },
  { group: 'Negocio', label: 'Campañas', to: '/centro/campanas', icon: 'M2 7h20v13H2zM16 7V4H8v3' },
  { group: 'Negocio', label: 'Contratos', to: '/centro/contratos', icon: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6' },
  { group: 'Negocio', label: 'Tarifas', to: '/centro/tarifas', icon: 'M5 2h14v20H5zM8 6h8M8 11h2M14 11h2M8 15h2M14 15h2' },
  { group: 'Negocio', label: 'Ingresos y gastos', to: '/centro/finanzas', icon: 'M3 7h18v13H3zM3 7l2-4h14l2 4M16 13h2' },
  { group: 'Crear', label: 'Ideas', to: '/centro/ideas', icon: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z' },
  { group: 'Crear', label: 'Idea a guion', to: '/centro/desarrollar', icon: 'M5 12h14M13 6l6 6-6 6' },
  { group: 'Crear', label: 'Guiones', to: '/centro/guiones', icon: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z' },
  { group: 'Crear', label: 'Teleprompter', to: '/centro/teleprompter', icon: 'M5 3l14 9-14 9z' },
  { group: 'Crear', label: 'Email Studio', to: '/centro/email', icon: 'M3 5h18v14H3zM3 7l9 6 9-6' },
  { group: 'Producir', label: 'Grabar', to: '/centro/grabar', icon: 'M12 3a4 4 0 0 0-4 4v5a4 4 0 0 0 8 0V7a4 4 0 0 0-4-4zM5 11a7 7 0 0 0 14 0M12 18v3' },
  { group: 'Producir', label: 'Días de grabación', to: '/centro/grabacion', icon: 'M3 5h18v14H3zM3 10h18M8 5v14' },
  { group: 'Producir', label: 'Biblioteca de material', to: '/centro/biblioteca', icon: 'M2 4h20v16H2zM7 4v16M17 4v16M2 12h20' },
  { group: 'Producir', label: 'Edit room', to: '/centro/edicion', icon: 'M6 3v18M18 3v18M3 8h6M15 16h6M3 16h6M15 8h6' },
  { group: 'Producir', label: 'Montaje', to: '/centro/montaje', icon: 'M2 6h6v12H2zM9 6h6v12H9zM16 6h6v12h-6z' },
  { group: 'Producir', label: 'Skills de edición', to: '/centro/skills', icon: 'M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.8 5.5 21l2-7.5L2 9h7z' },
  { group: 'Studio', label: 'Series y piezas', to: '/centro/studio', icon: 'M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z' },
  { group: 'Studio', label: 'Series IA', to: '/centro/series-ia', icon: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z' },
  { group: 'Studio', label: 'Bandeja', to: '/centro/bandeja', icon: 'M3 13l3-8h12l3 8v7H3zM3 13h5l1 3h6l1-3h5' },
  { group: 'Studio', label: 'Publicaciones', to: '/centro/publicaciones', icon: 'M4 4h16v4H4zM4 10h16v4H4zM4 16h10v4H4z' },
  { group: 'Studio', label: 'Photo Studio (portadas y carruseles)', to: '/centro/portadas', icon: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
  { group: 'Marca', label: 'Portafolio', to: '/centro/portafolio', icon: 'M3 3h18v18H3zM3 9h18M9 21V9' },
  { group: 'Marca', label: 'Media Kit', to: '/centro/media-kit', icon: 'M3 5h18v14H3zM7 10h4M7 14h10' },
  { group: 'Sistema', label: 'Ajustes', to: '/centro/ajustes', icon: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6' },
  { group: 'Sistema', label: 'Recursos', to: '/centro/recursos', icon: 'M4 4h4v16H4zM10 4h4v16h-4zM16 5l4 1-3 14-4-1z' },
  { group: 'Sistema', label: 'Automatizaciones', icon: 'M13 2 4 14h7l-1 8 9-12h-7z' }
];
