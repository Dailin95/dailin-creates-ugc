-- La cuenta con la que Dailin prueba el planner puede tener otro correo que su Centro. `own` la deja fuera de las analíticas.
alter table public.planner_people add column if not exists own boolean not null default false;
do $do$ declare f text := pg_get_functiondef('public.planner_stats(int)'::regprocedure); begin
  if position('not p.own' in f) = 0 then
    f := replace(f, 'where p.email is distinct from', 'where not p.own and p.email is distinct from');
    if position('not p.own' in f) = 0 then raise exception 'planner_stats cambió: revisar 0050'; end if;
    execute f;
  end if;
end $do$;
