-- Cada pieza puede quedar conectada a su proyecto de la Biblioteca (ganchos, guion y caption viajan con los clips). Ya aplicada.
alter table public.studio_pieces add column if not exists project_name text;
create index if not exists studio_pieces_project_idx on public.studio_pieces (owner_id, project_name);
