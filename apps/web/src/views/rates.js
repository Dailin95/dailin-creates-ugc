import { sb } from '../supabase.js';
import { esc, $, money, toast, fmtDateTime } from '../ui.js';

// La fórmula es transparente y editable: todos los porcentajes son campos, ninguno es "dato de mercado".
export async function rates(root) {
  const { data: quotes } = await sb.from('rate_quotes').select('*').order('created_at', { ascending: false }).limit(20);
  const num = (id, label, v = '', extra = '') => `<label class="f"><span>${label}</span><input id="${id}" type="number" step="any" inputmode="decimal" min="0" value="${v}" ${extra}></label>`;
  root.innerHTML = `<div class="kicker">Calculadora de tarifas</div><h1>Tarifas</h1>
    <p class="lead">Total = (tarifa base × videos) + extras en porcentaje. Tú decides cada valor; nada viene precargado.</p>
    <div class="row"><form class="card" id="f">
      ${num('base', 'Tarifa base por video', '')}
      ${num('n', 'Cantidad de videos', 1)}
      ${num('usage', 'Extra por derechos de uso / whitelisting (%)', 0)}
      ${num('excl', 'Extra por exclusividad (%)', 0)}
      ${num('rush', 'Extra por entrega urgente (%)', 0)}
      <label class="f"><span>Moneda</span><select id="cur"><option>USD</option><option>EUR</option><option>MXN</option><option>COP</option></select></label>
      <div class="sum" style="margin-top:16px"><small>Total</small><div id="tot">${esc(money(0))}</div></div>
      <div class="acts"><button class="btn pink" type="submit">Guardar cotización</button></div><div class="err" id="err"></div>
    </form>
    <section><h2>Cotizaciones guardadas</h2><div class="list">${(quotes || []).length ? quotes.map((q) => `<div class="item"><div class="t">${esc(money(q.total, q.currency))}</div><div class="m">${esc(fmtDateTime(q.created_at))} · ${q.inputs.n} video(s) a ${esc(money(q.inputs.base, q.currency))}</div></div>`).join('') : '<div class="empty"><b>Sin cotizaciones</b>Guarda una para tener historial de lo que has cobrado.</div>'}</div></section></div>`;
  const read = () => {
    const v = (id) => Number($(`#${id}`, root).value) || 0;
    const inputs = { base: v('base'), n: v('n'), usage: v('usage'), excl: v('excl'), rush: v('rush') };
    const sub = inputs.base * inputs.n;
    return { inputs, total: Math.round(sub * (1 + (inputs.usage + inputs.excl + inputs.rush) / 100) * 100) / 100 };
  };
  const upd = () => ($('#tot', root).textContent = money(read().total, $('#cur', root).value));
  root.querySelectorAll('input,select').forEach((i) => (i.oninput = upd));
  $('#f', root).onsubmit = async (e) => {
    e.preventDefault();
    const r = read();
    if (!r.total) { $('#err', root).textContent = 'Escribe una tarifa base mayor a 0.'; return; }
    const { error } = await sb.from('rate_quotes').insert({ inputs: r.inputs, total: r.total, currency: $('#cur', root).value });
    if (error) { $('#err', root).textContent = error.message; return; }
    toast('Cotización guardada');
    rates(root);
  };
}
