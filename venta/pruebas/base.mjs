// Separación entre compradoras, en Postgres local. Uso: npm i @electric-sql/pglite && node venta/pruebas/base.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
await db.exec(`create schema auth; create schema storage; create schema extensions;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true),'')::uuid $$;
create role anon; create role authenticated; create role service_role bypassrls;
grant usage on schema auth, storage, public to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, metadata jsonb);
create function storage.foldername(name text) returns text[] language sql as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
alter table storage.objects enable row level security; grant all on storage.objects to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
await db.exec(readFileSync(new URL('../base/esquema.sql', import.meta.url), 'utf8'));
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? '✓' : '✗ MAL', n, c ? '' : JSON.stringify(x)); };
const as = async (role, uid, head, fn) => { await db.exec(`set role ${role}; set t.uid='${uid ?? ''}'; set request.headers='${JSON.stringify(head ?? {})}'`); try { return await fn(); } catch (e) { return { error: e.message }; } finally { await db.exec(`reset role; set t.uid=''; set request.headers='{}'`); } };
const q = (s, p) => db.query(s, p).then((r) => r.rows);
const norls = await q(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not relrowsecurity`);
ok('toda tabla con RLS', norls.length === 0, norls);
const r0 = await db.query(`insert into auth.users(email) values ('x@x.com')`).catch((e) => e.message); ok('sin compra no hay cuenta', /sin acceso/.test(r0), r0);
await db.exec(`insert into public.invites(email) values ('a@a.com'),('b@b.com')`);
const [{ id: A }] = await q(`insert into auth.users(email) values ('A@a.com') returning id`); const [{ id: B }] = await q(`insert into auth.users(email) values ('b@b.com') returning id`);
ok('se crea su acceso', (await q(`select * from members`)).length === 2);
const tables = (await q(`select c.relname t from pg_class c join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid and a.attname='owner_id' where n.nspname='public' and c.relkind='r'`)).map((x) => x.t);
await as('authenticated', A, {}, async () => { await db.exec(`insert into brands(name) values('Marca de A'); insert into scripts(title,body) values('Guion A','x'); insert into studio_pieces(title) values('Guion A'); insert into brand_notes(section,body) values('frase','secreto de A'); insert into settings(preferences) values('{"name":"Ana"}'); insert into content_ideas(title) values ('i'); insert into calendar_items(title,starts_at) values('Publicar',now())`); });
// llena TODAS las tablas de A con una fila mínima cuando se puede, y mira que B y el público no lean ninguna.
let seen = 0;
for (const t of tables) for (const [role, uid, h] of [['authenticated', B, {}], ['anon', null, {}], ['anon', null, { 'x-vitrina': 'bea' }]]) { const r = await as(role, uid, h, () => q(`select * from public.${t} where owner_id='${A}'`)); if (Array.isArray(r) && r.length) { seen++; console.log('SE VE', t, role); } }
ok(`nadie ve lo de A en ${tables.length} tablas`, seen === 0);
ok('A ve lo suyo', (await as('authenticated', A, {}, () => q(`select * from brands`))).length === 1);
let w = await as('authenticated', B, {}, () => q(`insert into brands(owner_id,name) values('${A}','intrusa') returning id`)); ok('B no escribe como A', !!w.error, w);
w = await as('authenticated', B, {}, () => q(`update brands set name='x' returning id`)); ok('B no cambia lo de A', w.length === 0, w);
w = await as('authenticated', B, {}, () => q(`delete from scripts returning id`)); ok('B no borra lo de A', w.length === 0, w);
w = await as('authenticated', A, {}, () => q(`select set_handle('Ana-UGC') h`)); ok('nombre de página', w[0]?.h === 'ana-ugc', w);
w = await as('authenticated', B, {}, () => q(`select set_handle('ana-ugc') h`)); ok('nombre repetido', /ya lo tiene/.test(w.error), w);
w = await as('authenticated', B, {}, () => q(`update members set active=true, handle='zzz' returning 1`)); ok('no toca members', !!w.error, w);
await as('authenticated', B, {}, () => q(`select set_handle('bea')`));
await as('authenticated', A, {}, () => db.exec(`insert into portfolio_settings(display_name,is_published) values('Ana',true); insert into portfolio_items(title,is_published) values('v',true),('oculto',false); insert into media_kits(title,language,is_published,content) values('k','es',true,'{}'); insert into link_pages(is_published) values(true)`)).then((e) => e?.error && ok('publicar', false, e));
for (const t of ['portfolio_settings', 'portfolio_items', 'media_kits', 'link_pages']) { const a = await as('anon', null, { 'x-vitrina': 'ANA-ugc' }, () => q(`select is_published from ${t}`)); const b = await as('anon', null, { 'x-vitrina': 'bea' }, () => q(`select is_published from ${t}`)); const c = await as('anon', null, {}, () => q(`select is_published from ${t}`)); ok(`vitrina ${t}`, a.length === 1 && b.length === 0 && c.length === 0, [a, b, c]); }
w = await as('anon', null, { 'x-vitrina': 'ana-ugc' }, () => q(`select send_inquiry('{"name":"Marca","email":"m@m.com","message":"hola quiero trabajar","ms":9000}')`)); ok('formulario', !w.error, w);
w = await as('anon', null, { 'x-vitrina': 'bea' }, () => q(`select send_inquiry('{"name":"Marca","email":"m@m.com","message":"hola quiero trabajar","ms":9000}')`)); ok('sin publicar no recibe', !!w.error, w);
ok('solicitud de A', (await as('authenticated', A, {}, () => q('select * from inquiries'))).length === 1 && (await as('authenticated', B, {}, () => q('select * from inquiries'))).length === 0);
w = await as('anon', null, { 'x-vitrina': 'ana-ugc' }, () => db.exec(`insert into portfolio_events(visit,kind) values(gen_random_uuid(),'visita')`)); ok('visita cuenta', (await q(`select owner_id from portfolio_events`))[0]?.owner_id === A, w);
// Claude
const [{ t: tok }] = await as('authenticated', A, {}, () => q(`select new_claude_link() t`));
const call = (k, tool, a = {}) => as('anon', null, {}, () => db.query('select claude_call($1,$2,$3) r', [k, tool, JSON.stringify(a)]).then((r) => r.rows[0].r));
ok('enlace malo', (await call('x', 'hola')).denied); let c = await call(tok, 'leer_mi_marca'); ok('lee marca', c.ok?.notas?.[0]?.texto === 'secreto de A' && c.ok.nombre === 'Ana', c);
for (const t of ['ver_calendario', 'ver_guiones', 'ver_resultados', 'ver_pendientes']) { c = await call(tok, t); ok(t, c.ok !== undefined, c); }
c = await call(tok, 'ver_guiones', { titulo: 'Guion' }); ok('guion entero', c.ok?.[0]?.guion === 'x', c);
c = await call(tok, 'guardar_idea', { titulo: 'Idea', nota: 'n' }); ok('idea', !!c.ok, c);
c = await call(tok, 'guardar_paquete', { titulo: 'P', guion: 'g', gancho: 'h', post: 'p', carrusel: 'c', equipo: { alma: 'brief', maya: 'guion', otro: 'x' } }); ok('paquete', !!c.ok?.id, c);
const pk = c.ok.id; ok('B no ve el paquete', (await as('authenticated', B, {}, () => q('select * from agent_packages'))).length === 0);
await as('authenticated', A, {}, () => q(`update agent_packages set status='changes', feedback='más corto' where id='${pk}'`));
const [{ t: tokB }] = await as('authenticated', B, {}, () => q(`select new_claude_link() t`)); c = await call(tokB, 'guardar_paquete', { id: pk, titulo: 'robo', guion: 'z' }); ok('Claude de B no toca lo de A', !!c.error, c);
c = await call(tok, 'ver_pendientes'); ok('ve cambios', c.ok.pedidos[0]?.cambios === 'más corto', c); c = await call(tok, 'guardar_paquete', { id: pk, titulo: 'P2', guion: 'g2', equipo: { maya: 'v2' } }); ok('versión 2', !!c.ok, c);
w = await as('authenticated', A, {}, () => q(`select approve_agent_package('${pk}') r`)); ok('aprobar', !!w[0]?.r?.piece_id, w);
c = await call(tok, 'guardar_paquete', { tipo: 'marca', titulo: 'M', marca: 'X', mensaje: 'hola' }); w = await as('authenticated', A, {}, () => q(`select approve_agent_package('${c.ok?.id}') r`)); ok('marca aprobada', !!w[0]?.r?.opportunity_id, [c, w]);
w = await as('authenticated', B, {}, () => q(`select token_hash from claude_links`)); ok('la huella no se lee', !!w.error, w);
w = await as('authenticated', A, {}, () => q(`select paste_package('{"titulo":"pegado","guion":"x"}') r`)); ok('pegar', !!w[0]?.r, w);
w = await as('anon', null, {}, () => q(`select team_package('${A}','{}')`)); ok('team_package cerrado', !!w.error, w); w = await as('authenticated', A, {}, () => q(`select claude_call('x','hola')`)); console.log('claude_call con sesión:', w.error ? 'cerrado' : 'abierto');
// archivos
w = await as('authenticated', A, {}, () => q(`insert into storage.objects(bucket_id,name,metadata) values('assets','${A}/f.png','{"size":62914560}') returning 1`)); ok('sube lo suyo', !w.error, w);
w = await as('authenticated', A, {}, () => q(`insert into storage.objects(bucket_id,name,metadata) values('assets','${A}/g.png','{"size":1}') returning 1`)); ok('tope', !!w.error, w);
w = await as('authenticated', B, {}, () => q(`insert into storage.objects(bucket_id,name) values('assets','${A}/g.png') returning 1`)); ok('B no sube a A', !!w.error, w); w = await as('authenticated', B, {}, () => q(`select * from storage.objects`)); ok('B no ve archivos', w.length === 0, w);
await db.exec(`update members set active=false where owner_id='${A}'`);
w = await as('authenticated', A, {}, () => q('select * from brands')); ok('acceso apagado', w.length === 0, w); ok('Claude apagado', (await call(tok, 'hola')).denied); w = await as('anon', null, { 'x-vitrina': 'ana-ugc' }, () => q('select title from portfolio_items')); ok('vitrina apagada', w.length === 0, w);
const fx = await q(`select p.proname f, r.rolname r from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join pg_roles r where n.nspname='public' and r.rolname in ('anon','authenticated') and p.prosecdef and has_function_privilege(r.oid,p.oid,'execute')`); console.log('definer abiertas:', fx.map((x) => `${x.f}:${x.r}`).join(' '));
const ow = await q(`select p.proname f from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon',p.oid,'execute')`); console.log('anon puede:', ow.map((x) => x.f).join(' '));
console.log(bad ? `${bad} MAL` : 'TODO BIEN');
