(() => {
  const API = window.MC_API;
  const $ = (q) => document.querySelector(q);
  const call = async (body) => {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'red');
    return j;
  };
  const SEEN = { mes: 'Plan del mes con sus portadas', guion: 'Un guion con sus tomas, su post y su carrusel', posts: 'Posts y carruseles diseñados desde los guiones', marcas: 'Lista de marcas con su etapa', inicio: 'Inicio: una sola tarea según tu tiempo' };
  const scr = $('#screen');
  if (scr) for (const b of document.querySelectorAll('#see button')) b.addEventListener('click', () => {
    document.querySelectorAll('#see button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const k = b.dataset.i;
    let im = scr.querySelector(`[data-k="${k}"]`);
    if (!im) { im = new Image(585, 1266); im.dataset.k = k; im.src = `img/${k}.webp`; scr.append(im); }
    im.alt = SEEN[k];
    im.decode().catch(() => undefined).then(() => scr.querySelectorAll('img').forEach((x) => { const on = x === im; x.classList.toggle('on', on); x.setAttribute('aria-hidden', String(!on)); }));
  });
  const f = $('#f');
  if (f) {
    const money = (c) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(c / 100);
    const set = (open) => { $('#shut').hidden = open; $('#open').hidden = !open; document.querySelectorAll('[data-open]').forEach((x) => { x.textContent = open ? x.dataset.open : x.dataset.shut; }); };
    call({ action: 'shop' }).then((s) => { set(s.open); if (s.price_cents) document.querySelectorAll('[data-price]').forEach((x) => { x.textContent = (x.closest('button') ? '\u00a0' : '') + money(s.price_cents); }); }, () => set(false));
    const WHY = { email: 'Revisa tu correo: parece incompleto.', agree: 'Falta marcar que leíste las condiciones.', closed: 'La venta se acaba de cerrar. Vuelve pronto.', have: 'Ese correo ya tiene su Centro. Entra desde «Ya lo tengo, entrar».', busy: 'Hay muchos intentos ahora. Espera unos minutos.', stripe: 'Stripe no respondió y no se te cobró nada. Prueba otra vez.' };
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = f.querySelector('.err'), btn = f.querySelector('button'), d = new FormData(f);
      const email = String(d.get('email')).trim();
      const bad = (m, n) => { err.textContent = m; f.elements[n]?.focus(); };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return bad(WHY.email, 'email');
      if (!d.get('agree')) return bad(WHY.agree, 'agree');
      err.textContent = ''; btn.disabled = true;
      try {
        const r = await call({ action: 'checkout', email, name: String(d.get('name')).trim(), agree: true, news: Boolean(d.get('news')) });
        const u = new URL(r.url);
        if (u.protocol !== 'https:') throw new Error('stripe');
        location.assign(u.href);
      } catch (x) { err.textContent = WHY[x.message] || 'No se pudo conectar. Revisa tu internet y prueba otra vez.'; btn.disabled = false; }
    });
    addEventListener('pageshow', () => { f.querySelector('button').disabled = false; });
  }
  const token = new URLSearchParams(location.search).get('t') || '';
  const ready = $('#listo');
  if (ready) {
    const say = (h, p, go) => { $('#h').innerHTML = h; $('#p').textContent = p; $('#go').hidden = !go; };
    let n = 0;
    const look = async () => {
      try {
        const r = await call({ action: 'view', token });
        if (r.pending || !r.ready) { if (++n < 20) return setTimeout(look, 3000); return say('Falta <i>confirmar</i>', 'Tu pago todavía no aparece. No pagues otra vez: espera unos minutos y abre esta página de nuevo, o escribe a hello@thelaunchera.com.', false); }
        $('#go').href = `../app/centro/login/?nueva=1`;
        say('Ya es <i>tuyo</i>', `Entra con ${r.email}. Te llega un código y creas tu contraseña.${r.mailed ? ' También te mandé un correo con estos pasos; si no lo ves, mira en spam.' : ''}`, true);
      } catch (x) { say('No encuentro <i>tu compra</i>', x.message === 'missing' ? 'Abre el enlace completo que te dio Stripe, o escribe a hello@thelaunchera.com con el correo de tu compra.' : 'No se pudo conectar. Revisa tu internet y recarga esta página.', false); }
    };
    look();
  }
  const out = $('#baja');
  if (out) out.addEventListener('click', async () => {
    out.disabled = true;
    try { await call({ action: 'bye', token }); $('#p').textContent = 'Listo. No te llegan más correos de novedades. Tu Centro sigue abierto como siempre.'; out.hidden = true; } catch { $('#p').textContent = 'No se pudo. Contesta uno de los correos con la palabra BAJA y te quito.'; out.disabled = false; }
  });
})();
