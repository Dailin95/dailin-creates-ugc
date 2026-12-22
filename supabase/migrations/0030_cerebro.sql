-- «Mi cerebro»: tres secciones nuevas en las notas que lee el equipo (audiencia, estrategia y estilo de edición).
-- Solo texto corto. La tabla ya tiene RLS por dueña (0020); aquí solo cambia la lista permitida.
alter table public.brand_notes drop constraint if exists brand_notes_section_check;
alter table public.brand_notes add constraint brand_notes_section_check
  check (section in ('historia', 'meta', 'frase', 'gusto', 'limite', 'audiencia', 'estrategia', 'edicion'));
