import { sb, loadError } from './supabase.js';
import { NAV, TABS, CRUD } from './modules.js';
import { esc, $, $$, icon, toast } from './ui.js';
import { crudView } from './crud.js';
import { overview } from './views/overview.js';
import { calendar } from './views/calendar.js';
import { rates } from './views/rates.js';
import { teleprompter } from './views/teleprompter.js';
import { portfolioEditor, publicPortfolio } from './views/portfolio.js';
import { studio, settings, menu } from './views/misc.js';

const app = document.getElementById('app');
const PARENT_NAV = { brand_contacts: 'brands', interactions: 'brands', deliverables: 'campaigns', portfolio_items: 'portfolio' };
let session = null;
let navToken = 0;

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

function fatal(msg) {
  app.innerHTML = `<div class="login"><div class="card"><h2>No se pudo iniciar</h2><p class="lead">${esc(msg)}</p><div class="acts"><button class="btn pink" onclick="location.reload()">Reintentar</button></div></div></div>`;
}

async function adoptHashSession() {
  // Enlace mágico: Supabase vuelve con #access_token=...; lo adoptamos y volvemos al router.
  const h = location.hash;
  if (!/access_token=/.test(h)) return;
  const p = new URLSearchParams(h.replace(/^#\/?/, ''));
  if (p.get('access_token') && p.get('refresh_token')) {
    await sb.auth.setSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token') });
  }
  location.replace(location.pathname + '#/app');
}

function loginView() {
  app.innerHTML = `<div class="login"><div class="halo"></div><div class="card">
    <div class="brand" style="margin-bottom:18px"><span class="logo">d</span>Dailin Creates</div>
    <h1 style="font-size:36px">Entrar a tu <i>estudio</i></h1>
    <p class="lead" style="font-size:15px">Acceso privado.</p>
    <div class="chips" role="tablist" style="margin-top:14px"><button class="chip on" data-mode="otp" role="tab">Código por correo</button><button class="chip" data-mode="pw" role="tab">Contraseña</button></div>
    <form id="f"><label class="f"><span>Correo</span><input name="email" type="email" required autocomplete="email" inputmode="email"></label>
      <label class="f" id="pwf" hidden><span>Contraseña</span><input name="password" type="password" autocomplete="current-password"></label>
      <label class="f" id="codef" hidden><span>Código de 6 dígitos</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></label>
      <div class="err" id="err" role="alert"></div>
      <div class="acts"><button class="btn pink" type="submit" id="go">Enviar código</button></div></form>
    <p style="margin-top:14px"><a href="#/">← Ver portfolio</a></p></div></div>`;
  let mode = 'otp', sent = false;
  const f = $('#f');
  const sync = () => {
    $('#pwf').hidden = mode !== 'pw';
    $('#codef').hidden = !(mode === 'otp' && sent);
    $('#go').textContent = mode === 'pw' ? 'Entrar' : sent ? 'Verificar código' : 'Enviar código';
    $$('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  };
  $$('[data-mode]').forEach((b) => (b.onclick = () => { mode = b.dataset.mode; sent = false; $('#err').textContent = ''; sync(); }));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const email = f.email.value.trim();
    const err = (m) => ($('#err').textContent = m);
    err('');
    $('#go').disabled = true;
    try {
      if (mode === 'pw') {
        const { error } = await sb.auth.signInWithPassword({ email, password: f.password.value });
        if (error) throw error;
      } else if (!sent) {
        const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
        if (error) throw error;
        sent = true;
        toast('Revisa tu correo');
      } else {
        const { error } = await sb.auth.verifyOtp({ email, token: f.code.value.trim(), type: 'email' });
        if (error) throw error;
      }
      if (mode === 'pw' || sent && f.code.value) { location.hash = '#/app'; return; }
    } catch (x) {
      err(/Signups not allowed|not found/i.test(x.message) ? 'Ese correo no tiene acceso.' : x.message);
    }
    $('#go').disabled = false;
    sync();
    if (sent) f.code.focus();
  };
}

function shell(active) {
  const side = NAV.map((g) => `<div class="grp">${esc(g.group)}</div>${g.items.map((i) => `<a href="#/app/${i.key}" class="${i.key === active ? 'on' : ''}">${icon(i.icon)}${esc(i.label)}</a>`).join('')}`).join('');
  const tabs = TABS.map((t) => `<a class="tab${t.key === active || (t.key === 'menu' && !TABS.some((x) => x.key === active)) ? ' on' : ''}" href="#/app/${t.key}">${icon(t.icon)}${esc(t.label)}</a>`).join('');
  app.innerHTML = `<div class="shell"><nav class="side" aria-label="Principal"><a class="brand" href="#/app"><span class="logo">d</span>Dailin <i>Creates</i></a>${side}</nav>
    <main class="main" id="main"><div class="halo"></div>
      <div class="top"><a class="brand" href="#/app"><span class="logo">d</span>Dailin <i>Creates</i></a><span style="flex:1"></span><a class="icon-btn" href="#/app/settings" aria-label="Ajustes">${icon('gear')}</a></div>
      <div id="view"></div></main>
    <nav class="tabbar" aria-label="Navegación">${tabs}</nav></div>`;
  return $('#view');
}

async function route() {
  const token = ++navToken;
  document.querySelectorAll('.tp,.scrim').forEach((e) => e.remove()); // cierra overlays al navegar
  if (loadError || !sb) return fatal('No se pudo cargar la conexión con la base de datos. Revisa tu internet.');
  await adoptHashSession();
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, query = ''] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const { data } = await sb.auth.getSession();
  session = data.session;

  if (parts[0] === 'login') { if (session) { location.hash = '#/app'; return; } return loginView(); }
  if (parts[0] !== 'app') return publicPortfolio(app);
  if (!session) { location.hash = '#/login'; return; }

  const key = parts[1] || 'overview';
  const active = PARENT_NAV[key] || key;
  const view = shell(active);
  window.scrollTo(0, 0);
  try {
    if (key === 'overview') await overview(view);
    else if (key === 'calendar_items') await calendar(view);
    else if (key === 'rates') await rates(view);
    else if (key === 'teleprompter') await teleprompter(view, query);
    else if (key === 'portfolio') await portfolioEditor(view, '');
    else if (key === 'studio') studio(view);
    else if (key === 'settings') await settings(view, session.user);
    else if (key === 'menu') menu(view, NAV);
    else if (CRUD[key]) await crudView(view, key, query);
    else view.innerHTML = '<h1>No encontrada</h1><p class="lead">Esa sección no existe.</p>';
  } catch (e) {
    if (token === navToken) view.innerHTML = `<div class="empty"><b>Algo falló</b>${esc(e.message || e)}</div>`;
  }
}

addEventListener('hashchange', route);
route();
