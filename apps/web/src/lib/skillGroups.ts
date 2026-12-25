export const SKILL_GROUPS: readonly { id: string; label: string; hint: string; slugs: readonly string[] }[] = [
  { id: 'talking', label: 'Talking head', hint: 'Videos donde tú hablas a cámara', slugs: ['dc-facecammaxxing', 'dc-glass-edit', 'dc-herk-edit-kit'] },
  { id: 'motion', label: 'Animación y motion', hint: 'Movimiento, gráficos y microhistorias', slugs: ['dc-animate-edit', 'dc-animation-styles', 'dc-motion-studio', 'dc-hyperframes', 'dc-remotion'] },
  { id: 'formato', label: 'Formato y diseño', hint: 'Composición, color y estética del reel', slugs: ['dc-demo-pantalla', 'dc-split-card', 'dc-split-journal', 'dc-frontend-design', 'dc-theme-factory'] },
  { id: 'equipo', label: 'Tu equipo', hint: 'Las cinco agentes de UGC', slugs: ['alma', 'maya', 'cleo', 'nova', 'vera'] },
  { id: 'general', label: 'Flujo general', hint: 'De la grabación a la edición final', slugs: ['video-editing'] }
];
export const groupOf = (slug: string) => SKILL_GROUPS.find((g) => g.slugs.includes(slug))?.id ?? 'otras';
