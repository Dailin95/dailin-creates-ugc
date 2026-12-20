import { sb } from '../supabase.js';
import { CRUD, LABELS } from '../modules.js';
import { esc, $, $$, icon, fmtDateTime, ymd } from '../ui.js';
import { openSheet } from '../crud.js';

let cursor = new Date();
let sel = ymd(new Date());

export async function calendar(root) {
  const cfg = CRUD.calendar_items;
  const y = cursor.getFullYear(), m = cursor.getMonth();
  const from = new Date(y, m, 1), to = new Date(y, m + 1, 1);
  const [{ data }, ideas, camps] = await Promise.all([
    sb.from('calendar_items').select('*').gte('starts_at', from.toISOString()).lt('starts_at', to.toISOString()).order('starts_at'),
    sb.from('content_ideas').select('id,title'),
    sb.from('campaigns').select('id,title'),
  ]);
  const rows = data || [];
  const fk = { idea_id: ideas.data || [], campaign_id: camps.data || [] };
  const byDay = {};
  rows.forEach((r) => (byDay[ymd(new Date(r.starts_at))] ||= []).push(r));
  const lead = (from.getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const today = ymd(new Date());
  const cells = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<div class="dow">${d}</div>`).join('') + '<div></div>'.repeat(lead) +
    Array.from({ length: days }, (_, i) => {
      const k = ymd(new Date(y, m, i + 1));
      return `<button class="day${k === today ? ' today' : ''}${k === sel ? ' sel' : ''}" data-d="${k}" aria-label="${k}">${i + 1}${byDay[k] ? '<i></i>' : ''}</button>`;
    }).join('');
  const label = (l => l[0].toUpperCase() + l.slice(1))(from.toLocaleDateString('es', { month: 'long', year: 'numeric' }).replace(' de ', ' '));
  const list = byDay[sel] || [];
  root.innerHTML = `<div class="kicker">Calendario editorial</div><h1>Calendario <i>editorial</i></h1>
    <div class="row"><section class="card" style="flex:2 1 340px">
      <div class="monthbar"><button class="icon-btn" id="prev" aria-label="Mes anterior">${icon('back')}</button><div class="lbl">${esc(label)}</div><button class="icon-btn" id="next" aria-label="Mes siguiente" style="transform:scaleX(-1)">${icon('back')}</button></div>
      <div class="cal">${cells}</div></section>
    <section style="flex:1 1 280px"><h2>${esc(new Date(sel + 'T12:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>
      <button class="btn" id="add" style="margin:12px 0">+ Agregar evento</button>
      <div class="list">${list.length ? list.map((r) => `<button class="item" data-id="${r.id}"><div class="t">${r.done ? '✓ ' : ''}${esc(r.title)}</div><div class="m"><span class="pill c${Math.max(0, cfg.fields[1].o.findIndex((o) => o.v === r.kind)) % 6}">${esc(LABELS['calendar_items.kind'][r.kind])}</span>${esc(fmtDateTime(r.starts_at))}</div></button>`).join('') : '<div class="empty">Nada agendado este día.</div>'}</div></section></div>`;
  const re = () => calendar(root);
  $('#prev', root).onclick = () => { cursor = new Date(y, m - 1, 1); re(); };
  $('#next', root).onclick = () => { cursor = new Date(y, m + 1, 1); re(); };
  $$('.day', root).forEach((b) => (b.onclick = () => { sel = b.dataset.d; re(); }));
  $$('.item', root).forEach((b) => (b.onclick = () => openSheet(cfg, rows.find((r) => r.id === b.dataset.id), fk, {}, null, re)));
  $('#add', root).onclick = () => openSheet(cfg, null, fk, { starts_at: new Date(sel + 'T10:00:00').toISOString() }, null, re);
}
