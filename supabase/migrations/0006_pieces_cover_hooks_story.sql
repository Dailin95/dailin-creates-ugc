alter table public.studio_pieces
  add column if not exists cover_text text,
  add column if not exists cover_note text,
  add column if not exists hooks_alt text,
  add column if not exists story text,
  add column if not exists cover_done boolean not null default false;
