/* Etapa 4: usuarios y permisos, registro de actividad, conexiones (FareHarbor, calendario, WhatsApp), menú agrupado. */
admPlugin(function (A) {
  var $ = A.$, esc = A.esc, me = null, fh = [];
  var ROLE_LBL = { owner: 'Dueño', manager: 'Encargado', staff: 'Personal' };
  var STAFF_VIEWS = ['hoy', 'reservas', 'calendario', 'crm', 'equipo', 'inventario', 'waivers'];
  var MANAGER_HIDE = ['usuarios', 'actividad', 'campanas'];

  A.addNav('conexiones', 'Conexiones', '<path d="M9 7H6a5 5 0 0 0 0 10h3M15 7h3a5 5 0 0 1 0 10h-3M8 12h8"/>', 'salud');
  A.addNav('usuarios', 'Usuarios', '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M18 8v6M15 11h6"/>', 'salud');
  A.addNav('actividad', 'Actividad', '<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="9"/>', 'salud');
  A.names.conexiones = 'Conexiones'; A.names.usuarios = 'Usuarios'; A.names.actividad = 'Actividad';

  /* ---- Menú agrupado ---- */
  var GROUPS = [['Operación', ['resumen', 'hoy', 'reservas', 'calendario', 'waivers']], ['Dinero', ['ventas', 'facturas', 'cupones', 'afiliados']], ['Clientes', ['crm', 'correos', 'campanas']], ['Negocio', ['tours', 'equipo', 'inventario']], ['Sistema', ['conexiones', 'usuarios', 'actividad', 'salud']]];
  (function () {
    var nav = $('nav'), link = nav.querySelector('a'), outer = document.querySelector('aside .navlbl'); if (outer) outer.style.display = 'none';
    GROUPS.forEach(function (g) {
      var lb = document.createElement('div'); lb.className = 'navgrp'; lb.textContent = g[0]; nav.insertBefore(lb, link);
      g[1].forEach(function (v) { var b = nav.querySelector('[data-view="' + v + '"]'); if (b) nav.insertBefore(b, link); });
    });
    [].forEach.call(nav.querySelectorAll('button[data-view]'), function (b) { var v = b.getAttribute('data-view'); if (!GROUPS.some(function (g) { return g[1].indexOf(v) >= 0; })) nav.insertBefore(b, link); });
  })();

  /* ---- Quién soy y qué puedo ver ---- */
  function applyRole() {
    var role = me.role, nav = $('nav');
    [].forEach.call(nav.querySelectorAll('button[data-view]'), function (b) {
      var v = b.getAttribute('data-view');
      var hide = role === 'staff' ? STAFF_VIEWS.indexOf(v) < 0 : role === 'manager' ? MANAGER_HIDE.indexOf(v) >= 0 : false;
      b.classList.toggle('hidden', hide);
    });
    [].forEach.call(nav.querySelectorAll('.navgrp'), function (lb) { var n = lb.nextElementSibling, any = false; while (n && !n.classList.contains('navgrp') && n.tagName !== 'A') { if (!n.classList.contains('hidden')) any = true; n = n.nextElementSibling; } lb.classList.toggle('hidden', !any); });
    var foot = document.querySelector('.side-foot'); if (foot) { var av = foot.querySelector('.av'), txt = foot.querySelector('div'); if (av) av.textContent = (me.name || 'A').charAt(0).toUpperCase(); if (txt && txt.firstChild) txt.firstChild.textContent = me.role === 'owner' ? 'Dueño' : me.name + ' · ' + ROLE_LBL[me.role]; }
    var hc = $('hoy-cancel'); if (hc) hc.classList.toggle('hidden', role === 'staff');
    if (role === 'staff') { var on = nav.querySelector('button.on'); if (!on || on.classList.contains('hidden')) A.setView('hoy'); }
  }

  /* ---- FareHarbor en la hoja del día ---- */
  A.dayExtras = A.dayExtras || [];
  A.dayExtras.push(function (date) {
    return fh.filter(function (e) { return e.date === date; }).map(function (e) {
      var m = /^([^:]+):\s*(.*)$/.exec(e.summary || ''), tour = m ? m[1].trim() : 'FareHarbor';
      return { time: e.time, name: m ? m[2] : e.summary, guests: e.guests, tour: tour, source: 'FareHarbor' };
    });
  });
  function loadFH() { return A.api('/api/admin/fareharbor?from=' + A.plusDays(-7) + '&to=' + A.plusDays(120)).then(function (d) { fh = d.events || []; return d; }).catch(function (er) { return { error: er.message }; }); }

  /* ---- Conexiones ---- */
  A.addSection('<section id="v-conexiones" class="hidden"><h1>Conexiones</h1><p class="sub">Servicios conectados al panel. Las claves se ponen en Vercel → Settings → Environment Variables (nunca en el chat).</p><div class="tgrid" id="cx-list"></div></section>');
  function cxCard(ok, title, desc, extra) { return '<article class="card"><div class="row"><strong>' + title + '</strong><span class="badge ' + (ok ? 'aprobada' : 'pendiente') + '">' + (ok ? 'Conectado' : 'Pendiente') + '</span></div><p class="muted" style="font-size:13px;margin:10px 0 0">' + desc + '</p>' + (extra || '') + '</article>'; }
  function renderCx(c, fhInfo) {
    $('cx-list').innerHTML =
      cxCard(c.fareharbor && !fhInfo.error, 'FareHarbor', c.fareharbor ? (fhInfo.error ? esc(fhInfo.error) : 'Leyendo su calendario: ' + (fhInfo.total || 0) + ' reservas. Aparecen en la Hoja del día.') : 'Pon el enlace ICS de FareHarbor en la variable <b>FAREHARBOR_ICS_URL</b>. Lo encuentras en FareHarbor → Settings → Calendar feeds. Genera uno nuevo, porque el anterior quedó expuesto.', c.fareharbor ? '<button class="btn no" type="button" id="cx-fhref" style="margin-top:10px">↻ Leer de nuevo</button>' : '') +
      cxCard(!!c.calendarFeed, 'Tu calendario (Google o iPhone)', 'Suscríbete una vez y las reservas aparecen solas en tu calendario. Google Calendar → Otros calendarios → “Desde URL” → pega este enlace. Es privado: no lo compartas.',
        c.calendarFeed ? '<div style="display:flex;gap:6px;margin-top:10px"><input readonly value="' + esc(c.calendarFeed) + '" style="flex:1;min-width:0;font-size:12px"><button class="btn ok" type="button" id="cx-copy">Copiar</button></div>' : '') +
      cxCard(c.email, 'Correos (Resend)', c.email ? 'Los correos automáticos salen desde tu dominio.' : 'Faltan RESEND_API_KEY y EMAIL_FROM.') +
      cxCard(c.whatsapp, 'Avisos por WhatsApp', c.whatsapp ? 'Te llega un WhatsApp con cada solicitud nueva y cada pedido de cambio.' : 'Opcional y gratis con CallMeBot: desde tu WhatsApp envía “I allow callmebot to send me messages” al +34 644 66 32 62. Te contestan con una clave. Pon tu número en <b>CALLMEBOT_PHONE</b> (ej. 17877104297) y la clave en <b>CALLMEBOT_APIKEY</b>.') +
      cxCard(c.ai, 'Redacción con IA', c.ai ? 'Disponible en Correos y flujos.' : 'Falta ANTHROPIC_API_KEY (console.anthropic.com).');
    var cp = $('cx-copy'); if (cp) cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(c.calendarFeed) : Promise.reject()).then(function () { A.toast('Enlace copiado'); }).catch(function () { prompt('Enlace:', c.calendarFeed); }); };
    var rf = $('cx-fhref'); if (rf) rf.onclick = function () { A.api('/api/admin/fareharbor?refresh=1').then(function (d) { A.toast('FareHarbor: ' + (d.total || 0) + ' reservas'); loadFH(); }).catch(function (er) { A.toast(er.message); }); };
  }

  /* ---- Usuarios ---- */
  A.addSection('<section id="v-usuarios" class="hidden"><div class="pagehead"><div><h1>Usuarios</h1><p class="sub">Dale acceso a tu equipo con su propio usuario. Tú entras siempre como dueño, con la contraseña del panel.</p></div><div class="acts"><button class="btn ok" type="button" id="us-new">＋ Nuevo usuario</button></div></div>' +
    '<div class="panel" style="margin-bottom:14px"><div class="ph"><h3>Qué puede hacer cada rol</h3></div><div class="formgrid two" style="font-size:14px"><div><b>Encargado</b><p class="muted" style="margin:4px 0 0">Todo, menos usuarios, actividad y campañas.</p></div><div><b>Personal</b><p class="muted" style="margin:4px 0 0">Hoja del día, reservas, calendario, clientes, equipo, inventario y waivers. No ve ventas, facturas ni ajustes.</p></div></div></div><div id="us-list"></div></section>');
  A.addBody('<div id="us-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="us-title"><form class="modal-card" id="us-form" autocomplete="off"><div class="modal-head"><h3 id="us-title">Usuario</h3><button class="x" type="button" id="us-close" aria-label="Cerrar">×</button></div>' +
    '<div class="modal-body"><label>Usuario<input id="us-user" maxlength="30" required autocapitalize="none" spellcheck="false" placeholder="paola"></label><label>Nombre<input id="us-name" maxlength="80" required></label>' +
    '<label>Rol<select id="us-role"><option value="staff">Personal</option><option value="manager">Encargado</option></select></label><label id="us-pwl">Contraseña (mín. 10)<input id="us-pw" type="password" minlength="10" maxlength="200" autocomplete="new-password"></label>' +
    '<label class="full"><span class="switch"><input id="us-active" type="checkbox" checked> Activo</span></label><p class="muted full" style="font-size:12px;margin:0">Escribe tú la contraseña y compártela en persona. Se guarda cifrada; nadie la puede ver después.</p></div>' +
    '<div class="modal-foot"><button class="btn no hidden" type="button" id="us-del" style="color:var(--red)">Borrar</button><span class="err" id="us-err"></span><button class="btn ok" type="submit">Guardar</button></div></form></div>');
  var usList = [], usEdit = null;
  function renderUsers() {
    $('us-list').innerHTML = usList.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Usuario</th><th>Rol</th><th>Último acceso</th><th>Estado</th><th></th></tr></thead><tbody>' + usList.map(function (u) {
      return '<tr data-us="' + esc(u.username) + '"><td><strong>' + esc(u.name) + '</strong><div class="muted mono" style="font-size:12px">' + esc(u.username) + '</div></td><td>' + ROLE_LBL[u.role] + '</td><td>' + (u.lastLogin ? esc(new Date(u.lastLogin).toLocaleString('es-PR')) : '<span class="muted">Nunca</span>') + '</td><td><span class="badge ' + (u.active ? 'aprobada' : 'cancelada') + '">' + (u.active ? 'Activo' : 'Inactivo') + '</span></td><td style="text-align:right"><button class="btn no" type="button" data-usedit>✎ Editar</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty">Aún no hay usuarios. Crea uno para cada persona de tu equipo que necesite entrar.</div>';
  }
  function openUs(u) {
    usEdit = u; $('us-title').textContent = u ? 'Editar ' + u.name : 'Nuevo usuario'; $('us-err').textContent = '';
    $('us-user').value = u ? u.username : ''; $('us-user').disabled = !!u; $('us-name').value = u ? u.name : ''; $('us-role').value = u ? u.role : 'staff'; $('us-pw').value = ''; $('us-pw').required = !u;
    $('us-pwl').firstChild.textContent = u ? 'Nueva contraseña (vacío = no cambiar)' : 'Contraseña (mín. 10)'; $('us-active').checked = u ? u.active : true; $('us-del').classList.toggle('hidden', !u); $('us-modal').classList.remove('hidden');
  }
  $('us-new').addEventListener('click', function () { openUs(null); });
  $('us-list').addEventListener('click', function (e) { var b = e.target.closest('[data-usedit]'); if (!b) return; var n = b.closest('[data-us]').getAttribute('data-us'); openUs(usList.filter(function (u) { return u.username === n; })[0]); });
  $('us-close').addEventListener('click', function () { $('us-modal').classList.add('hidden'); });
  $('us-modal').addEventListener('click', function (e) { if (e.target === $('us-modal')) $('us-modal').classList.add('hidden'); });
  $('us-form').addEventListener('submit', function (e) {
    e.preventDefault();
    A.api('/api/admin/users', { username: $('us-user').value, name: $('us-name').value, role: $('us-role').value, password: $('us-pw').value, active: $('us-active').checked })
      .then(function (d) { usList = d.items; renderUsers(); $('us-pw').value = ''; $('us-modal').classList.add('hidden'); A.toast('Usuario guardado'); }).catch(function (er) { $('us-err').textContent = er.message; });
  });
  $('us-del').addEventListener('click', function () { if (!usEdit || !confirm('¿Borrar el usuario ' + usEdit.username + '? Ya no podrá entrar.')) return; A.api('/api/admin/users', { action: 'delete', username: usEdit.username }).then(function (d) { usList = d.items; renderUsers(); $('us-modal').classList.add('hidden'); }).catch(function (er) { A.toast(er.message); }); });

  /* ---- Actividad ---- */
  var ACT = { login: 'Entró al panel', update: 'Cambió una reserva', create: 'Creó una reserva', invoices: 'Facturas', tours: 'Editó un tour', crm: 'Clientes', coupons: 'Cupones', expenses: 'Gastos', affiliates: 'Afiliados', staff: 'Equipo', users: 'Usuarios', campaigns: 'Envió una campaña', cancelday: 'Canceló un día', outbox: 'Correos', automations: 'Automatizaciones', inventory: 'Inventario', waivers: 'Texto del waiver', ai: 'Usó la IA' };
  A.addSection('<section id="v-actividad" class="hidden"><div class="pagehead"><div><h1>Actividad</h1><p class="sub">Quién hizo qué en el panel y cuándo.</p></div><div class="acts"><select id="ac-month"></select></div></div><div class="toolbar"><input id="ac-q" type="search" placeholder="Buscar por persona o acción"></div><div id="ac-list"></div></section>');
  (function () { var ms = A.lastMonths(12).reverse(); $('ac-month').innerHTML = ms.map(function (m) { return '<option value="' + A.monthKey(m) + '">' + m.toLocaleDateString('es-PR', { month: 'long', year: 'numeric' }) + '</option>'; }).join(''); })();
  var acItems = [];
  function renderAct() {
    var q = $('ac-q').value.trim().toLowerCase();
    var list = acItems.filter(function (x) { return !q || (x.name + ' ' + x.user + ' ' + (ACT[x.action] || x.action) + ' ' + x.detail).toLowerCase().indexOf(q) >= 0; });
    $('ac-list').innerHTML = list.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Cuándo</th><th>Quién</th><th>Qué</th><th>Detalle</th></tr></thead><tbody>' + list.slice(0, 500).map(function (x) {
      return '<tr><td style="white-space:nowrap">' + esc(new Date(x.at).toLocaleString('es-PR', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })) + '</td><td>' + esc(x.name || x.user) + '</td><td>' + esc(ACT[x.action] || x.action) + '</td><td class="muted" style="font-size:13px">' + esc(x.detail || '') + (x.id ? ' <span class="mono" style="font-size:11px">' + esc(x.id) + '</span>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty">Sin actividad en este mes.</div>';
  }
  function loadAct() { A.api('/api/admin/activity?month=' + $('ac-month').value).then(function (d) { acItems = d.items || []; renderAct(); }).catch(function (er) { A.toast(er.message); }); }
  $('ac-month').addEventListener('change', loadAct); $('ac-q').addEventListener('input', renderAct);

  A.views.conexiones = function () { A.api('/api/admin/connections').then(function (c) { (c.fareharbor ? loadFH() : Promise.resolve({})).then(function (f) { renderCx(c, f || {}); }); }).catch(function (er) { A.toast(er.message); }); };
  A.views.usuarios = function () { A.api('/api/admin/users').then(function (d) { usList = d.items || []; renderUsers(); }).catch(function (er) { A.toast(er.message); }); };
  A.views.actividad = loadAct;
  var started = false;
  A.onLoad.push(function () {
    if (started) return; started = true;
    A.api('/api/admin/me').then(function (d) { me = d; applyRole(); }).catch(function () {});
    A.api('/api/admin/connections').then(function (c) { if (c.fareharbor) loadFH(); }).catch(function () {});
  });
});
