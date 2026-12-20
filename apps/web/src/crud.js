import { sb } from './supabase.js';
import { CRUD, LABELS, SKILL_SLUGS } from './modules.js';
import { esc, $, $$, toast, icon, money, fmtDate, fmtDateTime, toLocalInput, ymd, slugName } from './ui.js';
import { REPO_RAW } from './config.js';

export const params = (q) => Object.fromEntries(new URLSearchParams(q || ''));
const lab = (cfg, k, v) => LABELS[cfg.table + '.' + k]?.[v] ?? v;
const colorIdx = (cfg, k, v) => {
  const f = cfg.fields.find((x) => x.k === k);
  const i = f?.o ? f.o.findIndex((o) => o.v === v) : 0;
  return Math.max(0, i) % 6;
};
const uid = async () => (await sb.auth.getUser()).data.user.id;

async function loadFk(cfg) {
  const out = {};
  for (const f of cfg.fields.filter((f) => f.t === 'fk')) {
    const { data } = await sb.from(f.fk.table).select(`id,${f.fk.label}`).order(f.fk.label);
    out[f.k] = data || [];
  }
  return out;
}

function metaHtml(cfg, r, fk) {
  const bits = [];
  for (const k of cfg.meta || []) {
    const f = cfg.fields.find((x) => x.k === k);
    let v = r[k];
    if (v === null || v === undefined || v === '') continue;
    if (f?.t === 'select') bits.push(`<span class="pill c${colorIdx(cfg, k, v)}">${esc(lab(cfg, k, v))}</span>`);
    else if (f?.t === 'fk') bits.push(esc((fk[k] || []).find((o) => o.id === v)?.[f.fk.label] || ''));
    else if (f?.t === 'date') bits.push(esc(fmtDate(v)));
    else if (f?.t === 'datetime' || k.endsWith('_at')) bits.push(esc(fmtDateTime(v)));
    else if (k === 'amount') bits.push(esc(money(v, r.currency)));
    else if (typeof v === 'boolean') bits.push(v ? 'Sí' : 'No');
    else bits.push(esc(String(v).slice(0, 80)));
  }
  return bits.join('');
}

function financeSummary(rows) {
  const sum = (f) => rows.filter(f).reduce((a, r) => a + Number(r.amount), 0);
  const inc = sum((r) => r.kind === 'income' && r.status === 'paid');
  const exp = sum((r) => r.kind === 'expense' && r.status === 'paid');
  const pend = sum((r) => r.kind === 'income' && r.status === 'pending');
  return `<div class="sumrow">
    <div class="sum"><small>Cobrado</small><div>${esc(money(inc))}</div></div>
    <div class="sum" style="background:var(--yellow)"><small>Gastado</small><div>${esc(money(exp))}</div></div>
    <div class="sum" style="background:var(--green)"><small>Neto</small><div>${esc(money(inc - exp))}</div></div>
    <div class="sum" style="background:var(--blue)"><small>Por cobrar</small><div>${esc(money(pend))}</div></div>
  </div><p class="lead" style="font-size:12px">Totales en USD sin convertir otras monedas.</p>`;
}

export async function crudView(root, key, q) {
  const cfg = CRUD[key];
  const P = params(q);
  const fkParam = cfg.fk ? P[cfg.fk] : null;
  const prefill = { ...P };
  delete prefill.new;
  root.innerHTML = `<div class="kicker">${esc(cfg.title)}</div><h1>${esc(cfg.title.split(' ')[0])} <i>${esc(cfg.title.split(' ').slice(1).join(' '))}</i></h1><div class="empty">Cargando…</div>`;

  let query = sb.from(cfg.table).select('*').order(cfg.order[0], { ascending: cfg.order[1] });
  if (fkParam) query = query.eq(cfg.fk, fkParam);
  for (const f of cfg.fields.filter((f) => f.t === 'fk' && P[f.k])) query = query.eq(f.k, P[f.k]);
  const [{ data: rows, error }, fk] = await Promise.all([query, loadFk(cfg)]);
  if (error) { root.innerHTML = `<h1>${esc(cfg.title)}</h1><div class="empty"><b>No se pudo cargar</b>${esc(error.message)}</div>`; return; }

  let search = '';
  let chip = '';
  const sk = cfg.statusKey && cfg.fields.find((f) => f.k === cfg.statusKey)?.o;
  const back = cfg.parent ? `<a class="btn ghost" href="#/app/${cfg.parent}" style="min-height:40px;padding:0 16px;margin-bottom:14px">${icon('back')} ${esc(CRUD[cfg.parent].title)}</a>` : '';

  const draw = () => {
    const f = rows.filter((r) => (!chip || r[cfg.statusKey] === chip) && (!search || JSON.stringify(r).toLowerCase().includes(search)));
    $('#list', root).innerHTML = f.length
      ? f.map((r) => `<button class="item" data-id="${r.id}"><div class="t">${esc(r[cfg.titleField] || r[cfg.titleFallback] || '(sin título)')}</div><div class="m">${metaHtml(cfg, r, fk)}</div></button>`).join('')
      : `<div class="empty"><b>${esc(rows.length ? 'Sin resultados' : cfg.empty[0])}</b>${esc(rows.length ? 'Prueba con otra búsqueda o filtro.' : cfg.empty[1])}</div>`;
  };

  root.innerHTML = `${back}<div class="kicker">${esc(cfg.title)}</div>
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap">
      <h1>${esc(cfg.title)}</h1>
      <button class="btn pink" id="add">+ Nuevo</button>
    </div>
    ${cfg.summary === 'finance' ? financeSummary(rows) : ''}
    ${cfg.importSkills ? `<div class="row" style="margin-top:14px"><div class="card"><b>Importar desde el repositorio</b><p class="lead" style="margin-top:4px">Trae los 13 Skills guardados en el repo (los existentes se actualizan).</p><button class="btn" id="imp" style="margin-top:12px">Importar 13 Skills</button></div></div>` : ''}
    <div class="bar"><label class="search">${icon('search')}<input id="q" type="search" placeholder="Buscar…" aria-label="Buscar"></label></div>
    ${sk ? `<div class="chips" role="group" aria-label="Filtrar"><button class="chip on" data-chip="">Todos</button>${sk.map((o) => `<button class="chip" data-chip="${o.v}">${esc(o.l)}</button>`).join('')}</div>` : ''}
    <div class="list" id="list"></div>`;
  draw();

  $('#q', root).oninput = (e) => { search = e.target.value.toLowerCase(); draw(); };
  $$('[data-chip]', root).forEach((b) => (b.onclick = () => { chip = b.dataset.chip; $$('[data-chip]', root).forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
  $('#list', root).onclick = (e) => {
    const b = e.target.closest('.item');
    if (b) openSheet(cfg, rows.find((r) => r.id === b.dataset.id), fk, prefill, fkParam, () => crudView(root, key, q));
  };
  $('#add', root).onclick = () => openSheet(cfg, null, fk, prefill, fkParam, () => crudView(root, key, q));
  if (P.new) openSheet(cfg, null, fk, prefill, fkParam, () => crudView(root, key, q));
  if (cfg.importSkills) $('#imp', root).onclick = (e) => importSkills(e.target, () => crudView(root, key, q));
}

export function openSheet(cfg, rec, fk, prefill, fkParam, done) {
  const isNew = !rec;
  const val = (f) => {
    if (rec) return rec[f.k];
    if (prefill && prefill[f.k] !== undefined) return prefill[f.k];
    if (f.defNow) return new Date().toISOString();
    if (f.defToday) return ymd(new Date());
    return f.def ?? (f.t === 'checkbox' ? false : '');
  };
  const input = (f) => {
    const v = val(f);
    const id = `f_${f.k}`;
    const req = f.req ? ' required' : '';
    if (f.t === 'textarea') return `<textarea id="${id}" name="${f.k}"${req} style="${f.tall ? 'min-height:220px' : ''}">${esc(v)}</textarea>`;
    if (f.t === 'select') return `<select id="${id}" name="${f.k}">${f.o.map((o) => `<option value="${o.v}"${o.v === v ? ' selected' : ''}>${esc(o.l)}</option>`).join('')}</select>`;
    if (f.t === 'fk') return `<select id="${id}" name="${f.k}"><option value="">—</option>${(fk[f.k] || []).map((o) => `<option value="${o.id}"${o.id === v ? ' selected' : ''}>${esc(o[f.fk.label])}</option>`).join('')}</select>`;
    if (f.t === 'checkbox') return `<input id="${id}" name="${f.k}" type="checkbox"${v ? ' checked' : ''}>`;
    if (f.t === 'date') return `<input id="${id}" name="${f.k}" type="date" value="${esc(v || '')}"${req}>`;
    if (f.t === 'datetime') return `<input id="${id}" name="${f.k}" type="datetime-local" value="${esc(toLocalInput(v))}"${req}>`;
    if (f.t === 'number') return `<input id="${id}" name="${f.k}" type="number" step="any" inputmode="decimal" value="${esc(v ?? '')}"${req}>`;
    if (f.t === 'tags') return `<input id="${id}" name="${f.k}" type="text" value="${esc(Array.isArray(v) ? v.join(', ') : v || '')}">`;
    if (f.t === 'asset') return `<input id="${id}" name="${f.k}" type="file" accept="image/*,video/*"><small id="${id}_s" style="color:var(--mute)">${v ? 'Ya hay un archivo cargado. Elige otro para reemplazarlo.' : ''}</small>`;
    const type = f.t === 'url' ? 'url' : f.t === 'email' ? 'email' : 'text';
    return `<input id="${id}" name="${f.k}" type="${type}" value="${esc(v ?? '')}"${req} autocomplete="off">`;
  };

  const extras = rec
    ? [
        ...(cfg.links?.(rec) || []).map((l) => `<a class="btn ghost" href="#/app/${l.to}" data-close>${esc(l.label)}</a>`),
        ...(cfg.actions?.(rec) || []).map((a) => (a.href ? `<a class="btn ghost" href="${a.href}">${esc(a.label)}</a>` : `<button type="button" class="btn ghost" data-copy="${esc(a.copy)}">${esc(a.label)}</button>`)),
      ].join('')
    : '';

  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<form class="sheet" role="dialog" aria-modal="true" aria-label="${esc(cfg.singular)}">
    <h2>${isNew ? 'Nueva' : 'Editar'} <i>${esc(cfg.singular)}</i></h2>
    ${cfg.fields.map((f) => (f.t === 'checkbox' ? `<label class="f chk">${input(f)}<span>${esc(f.l)}</span></label>` : `<label class="f"><span>${esc(f.l)}${f.req ? ' *' : ''}</span>${input(f)}</label>`)).join('')}
    ${extras ? `<div class="linkrow">${extras}</div>` : ''}
    <div class="err" id="err"></div>
    <div class="acts">
      <button class="btn pink" type="submit">Guardar</button>
      <button class="btn ghost" type="button" data-close>Cerrar</button>
      ${isNew ? '' : '<button class="btn danger" type="button" id="del">Eliminar</button>'}
    </div></form>`;
  document.body.appendChild(scrim);
  const close = () => scrim.remove();
  scrim.onclick = (e) => { if (e.target === scrim || e.target.closest('[data-close]')) close(); };
  $$('[data-copy]', scrim).forEach((b) => (b.onclick = async () => { await navigator.clipboard?.writeText(b.dataset.copy); toast('Copiado'); }));
  const first = $('input:not([type=checkbox]),textarea,select', scrim);
  if (first && isNew) setTimeout(() => first.focus(), 60);

  const form = $('form', scrim);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('[type=submit]', form);
    btn.disabled = true;
    $('#err', form).textContent = '';
    try {
      const row = {};
      for (const f of cfg.fields) {
        const el = form.elements[f.k];
        let v = f.t === 'checkbox' ? el.checked : el.value;
        if (f.t === 'asset') {
          const file = el.files[0];
          if (!file) continue;
          $(`#f_${f.k}_s`, form).textContent = 'Subiendo…';
          v = await uploadAsset(file);
        } else if (f.t === 'number') v = v === '' ? null : Number(v);
        else if (f.t === 'datetime') v = v ? new Date(v).toISOString() : null;
        else if (f.t === 'tags') v = v.split(',').map((s) => s.trim()).filter(Boolean);
        else if (typeof v === 'string' && v.trim() === '' && !f.req) v = null;
        row[f.k] = v;
      }
      if (cfg.fk && fkParam && isNew) row[cfg.fk] = fkParam;
      if (cfg.table === 'scripts' && row.body == null) row.body = '';
      const res = isNew ? await sb.from(cfg.table).insert(row) : await sb.from(cfg.table).update(row).eq('id', rec.id);
      if (res.error) throw res.error;
      toast('Guardado');
      close();
      done();
    } catch (err) {
      $('#err', form).textContent = err.message || String(err);
      btn.disabled = false;
    }
  };
  const del = $('#del', scrim);
  if (del) del.onclick = async () => {
    if (!confirm(`¿Eliminar esta ${cfg.singular}? No se puede deshacer.`)) return;
    const { error } = await sb.from(cfg.table).delete().eq('id', rec.id);
    if (error) { $('#err', form).textContent = error.message; return; }
    toast('Eliminado');
    close();
    done();
  };
}

export async function uploadAsset(file) {
  const id = await uid();
  const path = `${id}/portfolio/${Date.now()}-${slugName(file.name)}`;
  const up = await sb.storage.from('portfolio').upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) throw up.error;
  const kind = file.type.startsWith('video') ? 'video' : file.type.startsWith('image') ? 'photo' : 'other';
  const { data, error } = await sb.from('media_assets').insert({ kind, bucket: 'portfolio', path, filename: file.name, mime_type: file.type, size_bytes: file.size }).select('id').single();
  if (error) throw error;
  return data.id;
}

async function importSkills(btn, done) {
  btn.disabled = true;
  btn.textContent = 'Importando…';
  let ok = 0;
  const failed = [];
  for (const slug of SKILL_SLUGS) {
    try {
      const r = await fetch(`${REPO_RAW}/.claude/skills/${slug}/SKILL.md`);
      if (!r.ok) throw new Error(r.status);
      const md = await r.text();
      const fm = /^---\n([\s\S]*?)\n---/.exec(md)?.[1] || '';
      const name = /^name:\s*(.+)$/m.exec(fm)?.[1]?.trim() || slug;
      const description = /^description:\s*(.+)$/m.exec(fm)?.[1]?.trim() || null;
      const { error } = await sb.from('resources_skills').upsert({ slug, name, description, content_md: md }, { onConflict: 'owner_id,slug' });
      if (error) throw error;
      ok++;
    } catch { failed.push(slug); }
  }
  toast(`${ok} de ${SKILL_SLUGS.length} importados${failed.length ? ' · fallaron: ' + failed.join(', ') : ''}`);
  done();
}
