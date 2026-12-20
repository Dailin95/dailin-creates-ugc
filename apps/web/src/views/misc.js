import { sb } from '../supabase.js';
import { esc, $, toast } from '../ui.js';

export function studio(root) {
  root.innerHTML = `<div class="kicker">Studio</div><h1>Video y <i>Foto</i></h1>
    <p class="lead">Aún no está disponible. Es la fase 4 del plan (ver ROADMAP) y se construye después de que el núcleo del negocio funcione contigo.</p>
    <div class="row"><section class="card"><h2>Video Editing Studio</h2><p class="lead">Subida de grabaciones, subtítulos, cortes, B-roll, textos animados y exportación.</p><span class="pill c1" style="margin-top:12px">Próximamente</span></section>
    <section class="card"><h2>Photo Studio</h2><p class="lead">Ajustes, recortes por formato y exportación de fotos.</p><span class="pill c1" style="margin-top:12px">Próximamente</span></section>
    <section class="card"><h2>AI Video Production Lab</h2><p class="lead">Requiere un proveedor de pago: no se activa sin tu autorización y un costo estimado.</p><span class="pill c1" style="margin-top:12px">Pendiente de tu OK</span></section></div>
    <p class="lead" style="margin-top:18px">Mientras tanto, la <a href="#/app/resources_skills">biblioteca de Skills</a> ya guarda las recetas de edición.</p>`;
}

export async function settings(root, user) {
  const { data: s } = await sb.from('settings').select('*').maybeSingle();
  const v = s || { language: 'es', default_currency: 'USD' };
  root.innerHTML = `<div class="kicker">Ajustes</div><h1>Ajustes</h1>
    <div class="row"><form class="card" id="f">
      <label class="f"><span>Idioma de la app</span><select name="language"><option value="es"${v.language === 'es' ? ' selected' : ''}>Español</option><option value="en"${v.language === 'en' ? ' selected' : ''}>English</option></select></label>
      <label class="f"><span>Moneda por defecto</span><select name="default_currency">${['USD', 'EUR', 'MXN', 'COP'].map((c) => `<option${c === v.default_currency ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
      <div class="err" id="err"></div><div class="acts"><button class="btn pink" type="submit">Guardar</button></div></form>
    <section class="card"><h2>Sesión</h2><p class="lead">Conectada como ${esc(user.email)}</p>
      <p class="lead" style="font-size:13px">En iPhone o iPad: Compartir → “Añadir a pantalla de inicio” para usarla como app.</p>
      <div class="acts"><button class="btn ghost" id="out">Cerrar sesión</button></div></section></div>`;
  $('#f', root).onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const { error } = await sb.from('settings').upsert({ language: f.language.value, default_currency: f.default_currency.value }, { onConflict: 'owner_id' });
    if (error) { $('#err', root).textContent = error.message; return; }
    toast('Ajustes guardados');
  };
  $('#out', root).onclick = async () => { await sb.auth.signOut(); location.hash = '#/login'; };
}

export function menu(root, NAV) {
  root.innerHTML = `<h1>Todo el <i>menú</i></h1>` + NAV.map((g) => `<div class="kicker" style="margin-top:22px">${esc(g.group)}</div><div class="list">${g.items.map((i) => `<a class="item" style="text-decoration:none" href="#/app/${i.key}"><div class="t">${esc(i.label)}</div></a>`).join('')}</div>`).join('');
}
