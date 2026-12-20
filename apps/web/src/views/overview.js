import { sb } from '../supabase.js';
import { esc, money, fmtDateTime } from '../ui.js';

const count = async (t, f) => {
  let q = sb.from(t).select('id', { count: 'exact', head: true });
  if (f) q = f(q);
  const { count: c } = await q;
  return c ?? 0;
};

export async function overview(root) {
  const hour = new Date().getHours();
  const hi = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  root.innerHTML = `<h1>${hi},<br><i>Dailin</i></h1><p class="lead">Cargando tu negocio…</p>`;
  const now = new Date().toISOString();
  const [brands, opps, camps, ideas, pending, upcoming] = await Promise.all([
    count('brands'),
    count('opportunities', (q) => q.in('status', ['applied', 'replied'])),
    count('campaigns', (q) => q.in('status', ['planning', 'in_production', 'review'])),
    count('content_ideas', (q) => q.in('status', ['idea', 'scripted'])),
    sb.from('transactions').select('amount').eq('kind', 'income').eq('status', 'pending'),
    sb.from('calendar_items').select('id,title,kind,starts_at').eq('done', false).gte('starts_at', now).order('starts_at').limit(5),
  ]);
  const owed = (pending.data || []).reduce((a, r) => a + Number(r.amount), 0);
  const ups = upcoming.data || [];
  const empty = brands + opps + camps + ideas + ups.length === 0 && owed === 0;
  const tile = (href, bg, label, n, hint) => `<a class="tile" href="#/app/${href}" style="background:${bg}"><b>${label}</b><span><span class="n" style="${String(n).length > 6 ? 'font-size:30px' : ''}">${n}</span><br><small>${hint}</small></span></a>`;
  root.innerHTML = `<h1>${hi},<br><i>Dailin</i></h1>
    <p class="lead">${empty ? 'Aún no hay datos: empieza registrando tu primera marca y todo lo demás se conecta solo.' : 'Así está tu negocio hoy.'}</p>
    <div class="grid">
      ${tile('brands', 'var(--yellow)', 'Marcas', brands, brands ? 'en tu CRM' : 'Registra la primera')}
      ${tile('opportunities', 'var(--pink-soft)', 'Postulaciones', opps, opps ? 'en curso' : 'Nada enviado aún')}
      ${tile('campaigns', 'var(--green)', 'Campañas activas', camps, camps ? 'en marcha' : 'Sin campañas')}
      ${tile('transactions', 'var(--blue)', 'Por cobrar', esc(money(owed)), owed ? 'pagos pendientes' : 'Sin pagos pendientes')}
    </div>
    <div class="row">
      <section class="card"><h2>Próximo en tu agenda</h2>
        ${ups.length ? ups.map((u) => `<a class="item" style="margin-top:8px;text-decoration:none" href="#/app/calendar_items"><div class="t">${esc(u.title)}</div><div class="m">${esc(fmtDateTime(u.starts_at))}</div></a>`).join('') : '<div class="empty"><b>Nada agendado</b>Programa un rodaje, una edición o una publicación.</div>'}
      </section>
      <section class="dark"><h2 style="font-size:28px">Ideas guardadas: <i>${ideas}</i></h2>
        <p style="margin:10px 0 16px">${ideas ? 'Conviértelas en guion y agéndalas.' : 'Anota tu primera idea de contenido: toma 10 segundos.'}</p>
        <a class="btn pink" href="#/app/content_ideas?new=1">Nueva idea</a>
      </section>
    </div>`;
}
