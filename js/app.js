/* TicketLima – lógica del frontend (aplicación de una sola página con rutas por hash: #/, #/eventos, #/evento/3, #/admin) */
const app   = document.getElementById('app');
const badge = document.getElementById('server-badge');
const $ = id => document.getElementById(id);

/* ---------- Utilidades ---------- */
// Escapa texto antes de ponerlo en el HTML (evita inyección de código desde los datos).
const esc   = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => 'S/ ' + Number(n).toFixed(2);
const fmt   = d => new Date(String(d).replace(' ', 'T')).toLocaleString('es-PE',
  { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

/* ---------- Insignia del servidor EC2 ---------- */
function setServer(s) { badge.textContent = 'Servidor EC2: ' + s; badge.classList.remove('down'); }
async function poll() {
  try {
    const d = await (await fetch('/api/status.php', { cache: 'no-store' })).json();
    setServer(d.servidor);
    badge.title = 'Host: ' + d.host;
  } catch (e) {
    badge.textContent = 'Servidor EC2: sin respuesta, reintentando…';
    badge.classList.add('down');
  }
}
setInterval(poll, 5000); poll();   // con el Load Balancer verás cómo alterna entre 1 y 2

/* ---------- Componentes ---------- */
// Color y emoji por categoría (se usan cuando el evento no tiene imagen)
const CAT = { 'Música': ['🎸', '#1F7A8C', '#fff'], 'Festivales': ['🎧', '#F5B921', '#12263A'], 'Teatro': ['🎭', '#C8402B', '#fff'],
              'Deportes': ['⚽', '#2F855A', '#fff'], 'Conferencias': ['💡', '#12263A', '#fff'] };

function cover(e, cls = '') {
  if (e.imagen) return `<div class="cover ${cls}"><img src="${esc(e.imagen)}" alt="${esc(e.nombre)}" loading="lazy"></div>`;
  const [icon, bg, fg] = CAT[e.categoria] || ['🎟️', '#12263A', '#fff'];
  return `<div class="cover ${cls}" style="background:${bg};color:${fg}" role="img" aria-label="${esc(e.categoria)}">${icon}</div>`;
}

function card(e) {
  const agotado = e.entradas_disponibles <= 0;
  return `<a class="card" href="#/evento/${e.id}">
    ${cover(e)}
    <div class="card-body">
      <span class="tag">${esc(e.categoria)}</span>
      <h3>${esc(e.nombre)}</h3>
      <p class="muted">📅 ${fmt(e.fecha_evento)}</p>
      <p class="muted">📍 ${esc(e.ubicacion)}</p>
    </div>
    <div class="card-foot"><strong>${money(e.precio)}</strong>
      <span class="btn btn-sm">${agotado ? 'Agotado' : 'Ver entradas'}</span></div>
  </a>`;
}

/* ---------- Vistas ---------- */
async function Home() {
  const evs = await Api.req('/events.php?destacados=1');
  const first = evs[0];
  app.innerHTML = `
  <section class="hero"><div class="container hero-in">
    <div>
      <h1>Tu próxima noche en Lima empieza aquí</h1>
      <p>Conciertos, festivales, teatro y deportes. Elige tu evento y reserva tus entradas en un minuto.</p>
      <a class="btn" href="#/eventos">Explorar eventos</a>
      ${first ? `<a class="btn btn-out" href="#/evento/${first.id}">Ver ${esc(first.nombre)}</a>` : ''}
    </div>
    ${first ? `<a class="card hero-ticket" href="#/evento/${first.id}" aria-label="Evento destacado">
      <div style="color:var(--noche)">${cover(first)}
      <div class="card-body"><span class="tag">${esc(first.categoria)}</span><h3>${esc(first.nombre)}</h3>
      <p class="muted">📅 ${fmt(first.fecha_evento)}</p></div>
      <div class="card-foot"><strong>${money(first.precio)}</strong><span class="muted small">${first.entradas_disponibles} disponibles</span></div></div>
    </a>` : ''}
  </div></section>
  <section class="container section"><h2>Eventos destacados</h2>
    <div class="grid">${evs.map(card).join('') || '<p class="muted">Todavía no hay eventos destacados.</p>'}</div>
    <div class="center"><a class="btn btn-out" href="#/eventos">Ver todos los eventos</a></div>
  </section>`;
}

async function Eventos() {
  const cats = await Api.req('/events.php?categorias=1');
  let cat = '', q = '', timer;
  app.innerHTML = `<section class="container section"><h2>Todos los eventos</h2>
    <div class="toolbar">
      <input id="q" type="search" placeholder="Buscar por nombre del evento" aria-label="Buscar evento">
      <div class="chips" id="chips"><button class="chip active" data-c="">Todos</button>
        ${cats.map(c => `<button class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    </div>
    <div class="grid" id="list"></div></section>`;

  async function load() {
    const p = new URLSearchParams();
    if (cat) p.set('categoria', cat);
    if (q) p.set('q', q);
    try {
      const evs = await Api.req('/events.php?' + p);
      $('list').innerHTML = evs.map(card).join('') || '<p class="muted">No hay eventos con esos filtros. Prueba con otra búsqueda o categoría.</p>';
    } catch (e) { $('list').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  }
  $('q').oninput = ev => { clearTimeout(timer); timer = setTimeout(() => { q = ev.target.value.trim(); load(); }, 300); };
  $('chips').onclick = ev => {
    const b = ev.target.closest('.chip'); if (!b) return;
    document.querySelectorAll('.chip').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); cat = b.dataset.c; load();
  };
  load();
}

async function Detalle(id) {
  const e = await Api.req('/events.php?id=' + id);
  const max = Math.min(10, e.entradas_disponibles);
  app.innerHTML = `<section class="container section detail">
    <div>
      ${cover(e, 'big')}
      <span class="tag">${esc(e.categoria)}</span>
      <h1>${esc(e.nombre)}</h1>
      <ul class="info">
        <li>📅 <b>Fecha y hora:</b> ${fmt(e.fecha_evento)}</li>
        <li>📍 <b>Lugar:</b> ${esc(e.ubicacion)}</li>
        <li>🎟️ <b>Precio:</b> ${money(e.precio)} por entrada</li>
        <li>✅ <b>Disponibles:</b> ${e.entradas_disponibles} de ${e.entradas_totales}</li>
      </ul>
      <p>${esc(e.descripcion)}</p>
    </div>
    <aside class="box" id="box">
      <h3>Reservar entradas</h3>
      <form id="rf">
        <label>Cantidad (máx. 10)<input type="number" id="cant" min="1" max="${max}" value="${max ? 1 : 0}" ${max ? '' : 'disabled'} required></label>
        <label>Nombre completo<input id="nom" maxlength="100" required></label>
        <label>Correo electrónico<input id="mail" type="email" maxlength="120" required></label>
        <label>Teléfono (opcional)<input id="tel" maxlength="20"></label>
        <div class="total"><span>Total</span><strong id="tot">${money(max ? e.precio : 0)}</strong></div>
        <button class="btn btn-block" id="go" ${max ? '' : 'disabled'}>${max ? 'Confirmar reserva' : 'Entradas agotadas'}</button>
        <p class="muted small" style="margin-top:10px">Reserva de demostración: no se realiza ningún pago real.</p>
      </form>
    </aside></section>`;

  // El total se recalcula al cambiar la cantidad
  $('cant').oninput = () => { $('tot').textContent = money(e.precio * (+$('cant').value || 0)); };

  $('rf').onsubmit = async ev => {
    ev.preventDefault();
    $('go').disabled = true;
    try {
      const r = await Api.req('/reservations.php', { method: 'POST', body: JSON.stringify({
        evento_id: e.id, cantidad: +$('cant').value, nombre: $('nom').value, email: $('mail').value, telefono: $('tel').value }) });
      $('box').innerHTML = `<div class="ok-box"><h3>¡Reserva confirmada!</h3>
        <p class="muted">Guarda tu código de reserva</p><div class="code">${esc(r.codigo)}</div>
        <p><b>${esc(r.evento)}</b></p><p>${r.cantidad} entrada(s) · Total ${money(r.total)}</p>
        <p class="muted small" style="margin-top:8px">Atendido por el servidor EC2: ${esc(r.servidor)}</p>
        <a class="btn btn-out btn-block" style="margin-top:16px" href="#/eventos">Seguir explorando</a></div>`;
    } catch (err) { toast(err.message, 'err'); $('go').disabled = false; }
  };
}

/* ---------- Administración (mini CMS de eventos) ---------- */
function adminLogin(msg = '') {
  app.innerHTML = `<section class="container section narrow"><div class="box"><h3>Acceso de administrador</h3>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <form id="lf"><label>Contraseña<input type="password" id="pw" required></label>
    <button class="btn btn-block">Ingresar</button></form></div></section>`;
  $('lf').onsubmit = async ev => {
    ev.preventDefault();
    try { const r = await Api.req('/login.php', { method: 'POST', body: JSON.stringify({ password: $('pw').value }) });
          Api.setToken(r.token); Admin(); }
    catch (e) { adminLogin(e.message); }
  };
}

async function Admin() {
  if (!Api.token) return adminLogin();
  let evs, res;
  try { [evs, res] = await Promise.all([Api.req('/events.php'), Api.req('/reservations.php')]); }
  catch (e) {
    if (e.status === 401) { Api.setToken(''); return adminLogin('Tu sesión terminó. Ingresa de nuevo.'); }
    throw e;
  }
  const F = n => $('f-' + n);
  const campos = ['nombre', 'categoria', 'ubicacion', 'precio', 'entradas_totales', 'imagen', 'descripcion'];

  app.innerHTML = `<section class="container section">
    <div class="row-between"><h2>Panel de administración</h2><button class="btn btn-sm btn-out" id="out">Cerrar sesión</button></div>
    <div class="box"><h3 id="ftitle">Nuevo evento</h3>
      <form id="ef" class="form-grid"><input type="hidden" id="f-id">
        <label>Nombre<input id="f-nombre" required></label>
        <label>Categoría<input id="f-categoria" list="cats" required>
          <datalist id="cats"><option>Música<option>Festivales<option>Teatro<option>Deportes<option>Conferencias</datalist></label>
        <label>Fecha y hora<input type="datetime-local" id="f-fecha" required></label>
        <label>Ubicación<input id="f-ubicacion" required></label>
        <label>Precio (S/)<input type="number" step="0.01" min="0" id="f-precio" required></label>
        <label>Entradas totales<input type="number" min="0" id="f-entradas_totales" required></label>
        <label class="full">URL de imagen (opcional)<input id="f-imagen" placeholder="https://…"></label>
        <label class="full">Descripción<textarea id="f-descripcion" rows="3"></textarea></label>
        <label class="check full"><input type="checkbox" id="f-destacado"> Mostrar como evento destacado</label>
        <div class="full"><button class="btn">Guardar evento</button>
          <button type="button" class="btn btn-out" id="cancel">Limpiar formulario</button></div>
      </form></div>

    <h3 class="mt">Eventos (${evs.length})</h3>
    <div class="table-wrap"><table><thead><tr><th>Evento</th><th>Categoría</th><th>Fecha</th><th>Precio</th><th>Disponibles</th><th></th></tr></thead>
      <tbody id="tev">${evs.map(e => `<tr><td>${esc(e.nombre)}</td><td>${esc(e.categoria)}</td><td>${fmt(e.fecha_evento)}</td>
        <td>${money(e.precio)}</td><td>${e.entradas_disponibles}/${e.entradas_totales}</td>
        <td><button class="btn btn-sm btn-out" data-act="edit" data-id="${e.id}">Editar</button>
            <button class="btn btn-sm btn-danger" data-act="del" data-id="${e.id}">Eliminar</button></td></tr>`).join('')}</tbody></table></div>

    <h3 class="mt">Reservas registradas (${res.length})</h3>
    <div class="table-wrap"><table><thead><tr><th>Código</th><th>Evento</th><th>Comprador</th><th>Correo</th><th>Cant.</th><th>Total</th><th>Servidor</th><th>Fecha</th></tr></thead>
      <tbody>${res.map(r => `<tr><td>${esc(r.codigo)}</td><td>${esc(r.evento)}</td><td>${esc(r.nombre)}</td><td>${esc(r.email)}</td>
        <td>${r.cantidad}</td><td>${money(r.total)}</td><td>EC2 ${esc(r.servidor)}</td><td>${fmt(r.creado)}</td></tr>`).join('')
        || '<tr><td colspan="8" class="muted">Aún no hay reservas.</td></tr>'}</tbody></table></div></section>`;

  function fill(e) {   // e = evento a editar, o null para limpiar el formulario
    $('ftitle').textContent = e ? 'Editar evento #' + e.id : 'Nuevo evento';
    F('id').value = e ? e.id : '';
    campos.forEach(c => F(c).value = e ? (e[c] ?? '') : '');
    F('fecha').value = e ? String(e.fecha_evento).slice(0, 16).replace(' ', 'T') : '';
    F('destacado').checked = e ? e.destacado == 1 : false;
  }

  $('cancel').onclick = () => fill(null);
  $('out').onclick = () => { Api.setToken(''); adminLogin(); };

  $('ef').onsubmit = async ev => {
    ev.preventDefault();
    const d = { fecha_evento: F('fecha').value, destacado: F('destacado').checked };
    campos.forEach(c => d[c] = F(c).value);
    const id = F('id').value;
    try {
      await Api.req('/events.php' + (id ? '?id=' + id : ''), { method: id ? 'PUT' : 'POST', body: JSON.stringify(d) });
      toast(id ? 'Evento actualizado' : 'Evento creado'); Admin();
    } catch (e) { toast(e.message, 'err'); }
  };

  $('tev').onclick = async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const e = evs.find(x => x.id == b.dataset.id);
    if (b.dataset.act === 'edit') { fill(e); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (b.dataset.act === 'del' && confirm('¿Eliminar "' + e.nombre + '" y todas sus reservas?')) {
      try { await Api.req('/events.php?id=' + e.id, { method: 'DELETE' }); toast('Evento eliminado'); Admin(); }
      catch (err) { toast(err.message, 'err'); }
    }
  };
}

/* ---------- Router ---------- */
const routes = [[/^#\/?$/, Home], [/^#\/eventos$/, Eventos], [/^#\/evento\/(\d+)$/, Detalle], [/^#\/admin$/, Admin]];

async function route() {
  const h = location.hash || '#/';
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.dataset.r === (h.startsWith('#/evento/') ? '#/eventos' : h)));
  for (const [re, fn] of routes) {
    const m = h.match(re);
    if (!m) continue;
    app.innerHTML = '<div class="loading">Cargando…</div>';
    try { await fn(...m.slice(1)); }
    catch (e) { app.innerHTML = `<div class="empty"><h3>Algo salió mal</h3><p>${esc(e.message)}</p><p><a class="btn btn-out" href="#/">Volver al inicio</a></p></div>`; }
    window.scrollTo(0, 0);
    return;
  }
  location.hash = '#/';
}
window.addEventListener('hashchange', route);
route();
