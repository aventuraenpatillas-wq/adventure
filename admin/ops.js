/* Etapa 1: Hoja del día, equipo/guías, clima y cancelación por día. */
admPlugin(function (A) {
  var $ = A.$, esc = A.esc;
  var staff = [], weather = null, dayDate = A.todayKey(), tourCaps = {};
  var WX = { 0: '☀️', 1: '🌤', 2: '⛅', 3: '☁️', 45: '🌫', 48: '🌫', 51: '🌦', 53: '🌦', 55: '🌧', 61: '🌦', 63: '🌧', 65: '🌧', 80: '🌦', 81: '🌧', 82: '⛈', 95: '⛈', 96: '⛈', 99: '⛈' };
  var RISK = { bajo: ['Buen día', '#14703A', '#E3F6EA'], medio: ['Revisar', '#8A6100', '#FFF6DD'], alto: ['Riesgo alto', '#A2262B', '#FDE7E7'] };
  function dLabel(k, o) { return new Date(k + 'T12:00:00').toLocaleDateString('es-PR', o || { weekday: 'long', day: 'numeric', month: 'long' }); }

  A.addNav('hoy', 'Hoy', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', 'reservas');
  A.addNav('equipo', 'Equipo', '<circle cx="12" cy="7" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>', 'inventario');
  A.names.hoy = 'Hoja del día'; A.names.equipo = 'Equipo';

  A.addSection(
    '<section id="v-hoy" class="hidden">' +
    '<div class="pagehead"><div><h1>Hoja del día</h1><p class="sub">Quién viene, a qué tour, cuánto falta por cobrar y quién guía. Marca la llegada de cada grupo.</p></div>' +
    '<div class="acts"><button class="btn ok" id="hoy-add" type="button">＋ Reserva</button><button class="btn no" id="hoy-print" type="button">🖨 Imprimir</button><button class="btn no" id="hoy-cancel" type="button" style="color:var(--red)">⛈ Cancelar el día</button></div></div>' +
    '<div class="wx-strip" id="wx-strip"></div>' +
    '<div class="dayhead"><button class="ghost" id="hoy-prev" type="button">‹</button><input type="date" id="hoy-date"><button class="ghost" id="hoy-next" type="button">›</button><button class="ghost" id="hoy-today" type="button">Hoy</button><button class="ghost" id="hoy-tom" type="button">Mañana</button><strong id="hoy-title"></strong></div>' +
    '<div id="hoy-alert"></div><div class="stats" id="hoy-stats"></div><div id="hoy-list"></div></section>' +
    '<section id="v-equipo" class="hidden">' +
    '<div class="pagehead"><div><h1>Equipo</h1><p class="sub">Guías y personal. Asígnalos a cada salida desde la Hoja del día o desde Reservas.</p></div>' +
    '<div class="acts"><button class="btn ok" id="st-add" type="button">＋ Agregar persona</button></div></div><div class="tgrid" id="st-list"></div></section>');

  A.addBody(
    '<div id="st-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="st-title"><form class="modal-card" id="st-form">' +
    '<div class="modal-head"><h3 id="st-title">Persona</h3><button class="x" type="button" id="st-close" aria-label="Cerrar">×</button></div>' +
    '<div class="modal-body"><label class="full">Nombre<input id="st-name" required maxlength="80"></label><label>Teléfono<input id="st-phone" maxlength="40"></label>' +
    '<label>Rol<input id="st-role" maxlength="40" list="st-roles" placeholder="Guía"><datalist id="st-roles"><option>Guía</option><option>Capitán</option><option>Ayudante</option><option>Oficina</option><option>Chofer</option></datalist></label>' +
    '<label class="full">Notas<input id="st-notes" maxlength="300" placeholder="Certificaciones, idiomas…"></label><label class="full"><span class="switch"><input id="st-active" type="checkbox" checked> Activo</span></label></div>' +
    '<div class="modal-foot"><button class="btn no hidden" type="button" id="st-del" style="color:var(--red)">Borrar</button><span class="err" id="st-err"></span><button class="btn ok" type="submit">Guardar</button></div></form></div>');

  /* ---- datos ---- */
  function loadStaff() { return A.api('/api/admin/staff').then(function (d) { staff = d.items || []; }).catch(function () {}); }
  function loadWeather() { return A.api('/api/admin/weather').then(function (d) { weather = d.days || []; }).catch(function () { weather = []; }); }
  function loadCaps() { return A.api('/api/admin/tours').then(function (d) { tourCaps = {}; (d.tours || []).forEach(function (t) { if (t.capacity) tourCaps[t.name] = t.capacity; }); }).catch(function () {}); }
  function staffName(id) { var s = staff.filter(function (x) { return x.id === id; })[0]; return s ? s.name : ''; }
  function guideSelect(it, attr) {
    var act = staff.filter(function (s) { return s.active || s.id === it.guide; });
    return '<select ' + attr + '="' + esc(it.id) + '" class="gsel"><option value="">— Sin guía —</option>' + act.map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === it.guide ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select>';
  }
  function upd(it, patch, msg) {
    var body = { id: it.id, status: it.status }; for (var k in patch) body[k] = patch[k];
    return A.api('/api/admin/update', body).then(function (d) { var all = A.items(), i = all.map(function (x) { return x.id; }).indexOf(it.id); if (i >= 0 && d.item) all[i] = d.item; if (msg) A.toast(msg); return d; });
  }

  /* ---- Clima ---- */
  function wxCard(d, sel) {
    var r = RISK[d.risk] || RISK.bajo;
    return '<button type="button" class="wx' + (sel ? ' sel' : '') + '" data-wx="' + d.date + '" style="border-color:' + (d.risk === 'bajo' ? 'var(--line)' : r[1]) + '">' +
      '<span class="wx-d">' + esc(dLabel(d.date, { weekday: 'short', day: 'numeric' })) + '</span><span class="wx-i">' + (WX[d.code] || '🌡') + '</span>' +
      '<b>' + Math.round(d.max) + '°</b><span class="wx-s">💨 ' + Math.round(d.wind) + ' km/h · 🌧 ' + (d.rain == null ? '–' : d.rain) + '%' + (d.wave != null ? ' · 🌊 ' + d.wave.toFixed(1) + ' m' : '') + '</span>' +
      '<span class="wx-r" style="color:' + r[1] + ';background:' + r[2] + '">' + r[0] + '</span></button>';
  }
  function renderWxStrip(el, selDate) { el.innerHTML = weather && weather.length ? weather.map(function (d) { return wxCard(d, d.date === selDate); }).join('') : '<p class="muted" style="margin:0">Pronóstico no disponible ahora.</p>'; }

  /* Clima en el Resumen */
  var rs = $('v-resumen');
  if (rs) { var box = document.createElement('div'); box.className = 'panel'; box.style.marginBottom = '14px'; box.innerHTML = '<div class="ph"><h3>Clima en Patillas · 7 días</h3><span class="muted">Viento, lluvia y olas</span></div><div class="wx-strip" id="wx-dash"></div>'; rs.insertBefore(box, $('kpis').nextSibling); }
  $('wx-dash') && $('wx-dash').addEventListener('click', function (e) { var b = e.target.closest('[data-wx]'); if (!b) return; dayDate = b.getAttribute('data-wx'); A.setView('hoy'); });

  /* ---- Hoja del día ---- */
  function renderHoy() {
    $('hoy-date').value = dayDate;
    var t = dLabel(dayDate); $('hoy-title').textContent = t.charAt(0).toUpperCase() + t.slice(1);
    renderWxStrip($('wx-strip'), dayDate);
    var w = (weather || []).filter(function (d) { return d.date === dayDate; })[0];
    $('hoy-alert').innerHTML = w && w.risk !== 'bajo' ? '<div class="alert ' + w.risk + '">⚠️ ' + (w.risk === 'alto' ? 'Riesgo alto para salidas en el agua' : 'Revisa las condiciones') + ': viento ' + Math.round(w.wind) + ' km/h, ráfagas ' + Math.round(w.gust) + ' km/h' + (w.wave != null ? ', olas ' + w.wave.toFixed(1) + ' m' : '') + ', lluvia ' + w.rain + '%.</div>' : '';
    var list = A.items().filter(function (it) { return it.date === dayDate && (it.status === 'aprobada' || it.status === 'pendiente'); });
    var extra = (A.dayExtras || []).reduce(function (acc, f) { try { return acc.concat(f(dayDate) || []); } catch (e) { return acc; } }, []);
    var ppl = 0, paid = 0, due = 0, ins = 0;
    list.forEach(function (it) { ppl += Number(it.guests) || 0; if (it.paid) paid += Number(it.amount) || 0; var bal = (it.total || 0) - (it.amount || 0); if (it.total && bal > 0) due += bal; else if (it.status === 'aprobada' && !it.paid) due += 0; if (it.checkedIn) ins++; });
    extra.forEach(function (x) { ppl += Number(x.guests) || 0; });
    $('hoy-stats').innerHTML = '<div class="stat"><b>' + (list.length + extra.length) + '</b><span>Reservas</span></div><div class="stat"><b>' + ppl + '</b><span>Personas</span></div><div class="stat"><b>' + ins + '/' + list.length + '</b><span>Llegaron</span></div><div class="stat"><b>' + A.money(paid) + '</b><span>Cobrado</span></div><div class="stat"><b style="color:' + (due ? '#B7791F' : 'inherit') + '">' + A.money(due) + '</b><span>Saldo por cobrar</span></div>';
    if (!list.length && !extra.length) { $('hoy-list').innerHTML = '<div class="empty">No hay salidas este día.</div>'; return; }
    var groups = {};
    list.forEach(function (it) { (groups[it.tour] = groups[it.tour] || []).push({ it: it }); });
    extra.forEach(function (x) { (groups[x.tour] = groups[x.tour] || []).push({ ext: x }); });
    $('hoy-list').innerHTML = Object.keys(groups).sort().map(function (tour) {
      var g = groups[tour].sort(function (a, b) { return String((a.it || a.ext).time || '').localeCompare(String((b.it || b.ext).time || '')); });
      var gp = g.reduce(function (s, x) { return s + (Number((x.it || x.ext).guests) || 0); }, 0), cap = tourCaps[tour];
      return '<div class="panel daygrp"><div class="ph"><h3>' + esc(tour) + '</h3><span class="muted">' + gp + ' persona(s)' + (cap ? ' · cupo ' + cap + (gp > cap ? ' <b style="color:var(--red)">¡sobrecupo!</b>' : ' · quedan ' + (cap - gp)) : '') + '</span></div>' +
        g.map(function (x) {
          if (x.ext) return '<div class="dayrow ext"><span class="dr-t">' + esc(x.ext.time || '—') + '</span><div class="dr-m"><strong>' + esc(x.ext.name || 'Reserva') + '</strong><span class="muted">' + esc(x.ext.guests ? x.ext.guests + ' persona(s)' : '') + ' · ' + esc(x.ext.source || 'FareHarbor') + '</span></div><span class="tagc">' + esc(x.ext.source || 'FareHarbor') + '</span></div>';
          var it = x.it, bal = it.total ? Math.max(0, it.total - (it.amount || 0)) : null, digits = String(it.phone || '').replace(/\D/g, '');
          var pay = it.paid && (bal === null || bal === 0) ? '<span class="badge aprobada">Pagado</span>' : bal ? '<span class="badge pendiente">Debe ' + A.money(bal) + '</span>' : it.status === 'pendiente' ? '<span class="badge pendiente">Sin confirmar</span>' : '<span class="badge pendiente">Sin pagar</span>';
          return '<div class="dayrow' + (it.checkedIn ? ' in' : '') + '"><label class="chk" title="Llegó"><input type="checkbox" data-chk="' + esc(it.id) + '"' + (it.checkedIn ? ' checked' : '') + '><span></span></label>' +
            '<span class="dr-t">' + esc(it.time || '—') + '</span><div class="dr-m"><strong>' + esc(it.name) + ' · ' + esc(it.guests) + ' pers.</strong><span class="muted">' + esc(it.phone) + (it.notes ? ' · ' + esc(it.notes) : '') + (it.adminNote ? ' · 📝 ' + esc(it.adminNote) : '') + '</span>' +
            (A.dayRowExtras || []).map(function (f) { try { return f(it) || ''; } catch (e) { return ''; } }).join('') + '</div>' +
            pay + guideSelect(it, 'data-dguide') + '<a class="btn wa noprint" target="_blank" rel="noopener" href="https://wa.me/' + esc(digits) + '">WhatsApp</a></div>';
        }).join('') + '</div>';
    }).join('');
  }
  function go(d) { dayDate = d; renderHoy(); }
  $('hoy-add').addEventListener('click', function () { if (A.newBkOn) A.newBkOn($('hoy-date').value || null); });
  $('hoy-date').addEventListener('change', function () { if (this.value) go(this.value); });
  $('hoy-prev').addEventListener('click', function () { var d = new Date(dayDate + 'T12:00:00'); d.setDate(d.getDate() - 1); go(d.toISOString().slice(0, 10)); });
  $('hoy-next').addEventListener('click', function () { var d = new Date(dayDate + 'T12:00:00'); d.setDate(d.getDate() + 1); go(d.toISOString().slice(0, 10)); });
  $('hoy-today').addEventListener('click', function () { go(A.todayKey()); });
  $('hoy-tom').addEventListener('click', function () { go(A.plusDays(1)); });
  $('wx-strip').addEventListener('click', function (e) { var b = e.target.closest('[data-wx]'); if (b) go(b.getAttribute('data-wx')); });
  $('hoy-print').addEventListener('click', function () { document.body.classList.add('printing-day'); window.print(); setTimeout(function () { document.body.classList.remove('printing-day'); }, 500); });
  $('hoy-list').addEventListener('change', function (e) {
    var c = e.target.closest('[data-chk]'), g = e.target.closest('[data-dguide]'), id = (c || g) && (c || g).getAttribute(c ? 'data-chk' : 'data-dguide');
    var it = A.items().filter(function (x) { return x.id === id; })[0]; if (!it) return;
    if (c) upd(it, { checkedIn: c.checked }, c.checked ? it.name + ' llegó ✓' : 'Llegada desmarcada').then(renderHoy).catch(function (er) { A.toast(er.message); });
    if (g) upd(it, { guide: g.value }, g.value ? 'Guía asignado: ' + staffName(g.value) : 'Guía quitado').catch(function (er) { A.toast(er.message); });
  });
  $('hoy-cancel').addEventListener('click', function () {
    var n = A.items().filter(function (it) { return it.date === dayDate && (it.status === 'aprobada' || it.status === 'pendiente'); }).length;
    if (!n) { A.toast('No hay reservas activas ese día'); return; }
    var why = prompt('Vas a cancelar ' + n + ' reserva(s) del ' + dLabel(dayDate) + ' y avisar a cada cliente por correo.\n\nMotivo (va en el correo):', 'mal tiempo');
    if (why === null) return;
    A.api('/api/admin/cancelday', { date: dayDate, reason: why || 'mal tiempo' }).then(function (d) {
      A.toast(d.cancelled.length + ' reserva(s) canceladas');
      var wa = d.cancelled.filter(function (x) { return x.phone; }).map(function (x) {
        var txt = 'Hola ' + String(x.name || '').split(' ')[0] + ', lamentamos avisarte que cancelamos tu tour ' + x.tour + ' del ' + dLabel(dayDate) + ' por ' + (why || 'mal tiempo') + '. Te ayudamos a escoger otra fecha o te devolvemos el pago.';
        return '<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/' + esc(String(x.phone).replace(/\D/g, '')) + '?text=' + encodeURIComponent(txt) + '">WhatsApp a ' + esc(x.name) + '</a>';
      }).join(' ');
      $('hoy-alert').innerHTML = '<div class="alert medio">Canceladas: ' + d.cancelled.length + '. Si quieres, avísales también por WhatsApp:<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' + wa + '</div></div>';
      A.load();
    }).catch(function (er) { A.toast(er.message); });
  });

  /* ---- Equipo ---- */
  var stEdit = null;
  function renderStaff() {
    var tk = A.todayKey(), counts = {};
    A.items().forEach(function (it) { if (it.guide && it.date >= tk && it.status === 'aprobada') counts[it.guide] = (counts[it.guide] || 0) + 1; });
    $('st-list').innerHTML = staff.length ? staff.map(function (s) {
      return '<article class="card stc' + (s.active ? '' : ' off') + '" data-st="' + esc(s.id) + '"><div class="row"><div class="cl"><span class="av2" style="background:' + esc(s.color) + '">' + esc(s.name.charAt(0).toUpperCase()) + '</span><div><strong>' + esc(s.name) + '</strong><div class="muted" style="font-size:12px">' + esc(s.role) + (s.phone ? ' · ' + esc(s.phone) : '') + '</div></div></div>' + (s.active ? '' : '<span class="tagc">Inactivo</span>') + '</div>' +
        (s.notes ? '<p class="muted" style="font-size:13px;margin:10px 0 0">' + esc(s.notes) + '</p>' : '') +
        '<div class="row" style="margin-top:12px"><span class="muted" style="font-size:13px">' + (counts[s.id] || 0) + ' salida(s) próximas</span><div style="display:flex;gap:6px">' + (s.phone ? '<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/' + esc(String(s.phone).replace(/\D/g, '')) + '">WhatsApp</a>' : '') + '<button class="btn no" type="button" data-stedit>✎ Editar</button></div></div></article>';
    }).join('') : '<div class="empty">Agrega a tus guías y personal para asignarlos a cada salida.</div>';
  }
  function openSt(s) {
    stEdit = s; $('st-title').textContent = s ? 'Editar ' + s.name : 'Agregar persona'; $('st-err').textContent = '';
    $('st-name').value = s ? s.name : ''; $('st-phone').value = s ? s.phone : ''; $('st-role').value = s ? s.role : 'Guía'; $('st-notes').value = s ? s.notes : ''; $('st-active').checked = s ? s.active : true;
    $('st-del').classList.toggle('hidden', !s); $('st-modal').classList.remove('hidden');
  }
  $('st-add').addEventListener('click', function () { openSt(null); });
  $('st-list').addEventListener('click', function (e) { var b = e.target.closest('[data-stedit]'); if (!b) return; var id = b.closest('[data-st]').getAttribute('data-st'); openSt(staff.filter(function (x) { return x.id === id; })[0]); });
  $('st-close').addEventListener('click', function () { $('st-modal').classList.add('hidden'); });
  $('st-modal').addEventListener('click', function (e) { if (e.target === $('st-modal')) $('st-modal').classList.add('hidden'); });
  $('st-form').addEventListener('submit', function (e) {
    e.preventDefault();
    A.api('/api/admin/staff', { item: { id: stEdit && stEdit.id, name: $('st-name').value, phone: $('st-phone').value, role: $('st-role').value, notes: $('st-notes').value, active: $('st-active').checked } })
      .then(function (d) { staff = d.items; renderStaff(); $('st-modal').classList.add('hidden'); A.toast('Guardado'); }).catch(function (er) { $('st-err').textContent = er.message; });
  });
  $('st-del').addEventListener('click', function () {
    if (!stEdit || !confirm('¿Borrar a ' + stEdit.name + ' del equipo? Las reservas asignadas quedan sin guía.')) return;
    A.api('/api/admin/staff', { action: 'delete', id: stEdit.id }).then(function (d) { staff = d.items; renderStaff(); $('st-modal').classList.add('hidden'); A.toast('Borrado'); }).catch(function (er) { A.toast(er.message); });
  });

  /* ---- En cada reserva: guía ---- */
  A.cardExtras.push(function (it) {
    if (!staff.length || (it.status !== 'aprobada' && it.status !== 'pendiente')) return it.guide ? '<p class="res-note">👤 Guía: ' + esc(staffName(it.guide) || '—') + '</p>' : '';
    return '<div class="paybox"><span class="muted" style="font-size:13px;font-weight:600">Guía</span>' + guideSelect(it, 'data-cguide') + (it.cancelReason ? '' : '') + '</div>';
  });
  A.cardExtras.push(function (it) { return it.status === 'cancelada' ? '<p class="res-note" style="background:#F1F3F6"><b>Cancelada</b>' + (it.cancelReason ? ' · ' + esc(it.cancelReason) : '') + '</p>' : ''; });
  $('list').addEventListener('change', function (e) {
    var g = e.target.closest('[data-cguide]'); if (!g) return; var it = A.items().filter(function (x) { return x.id === g.getAttribute('data-cguide'); })[0]; if (!it) return;
    upd(it, { guide: g.value }, g.value ? 'Guía: ' + staffName(g.value) : 'Guía quitado').catch(function (er) { A.toast(er.message); });
  });
  A.staffName = staffName; A.staff = function () { return staff; };

  A.views.hoy = function () { Promise.all([weather ? null : loadWeather(), loadCaps()]).then(renderHoy); renderHoy(); };
  A.views.equipo = function () { loadStaff().then(renderStaff); };
  A.views.resumen = function () { if (weather) renderWxStrip($('wx-dash'), null); else loadWeather().then(function () { renderWxStrip($('wx-dash'), null); }); };
  A.onLoad.push(function () {
    if (!staff.length) loadStaff().then(function () { A.render(); });
    if (!weather) loadWeather().then(function () { if ($('wx-dash')) renderWxStrip($('wx-dash'), null); });
    var n = A.items().filter(function (it) { return it.date === A.todayKey() && it.status === 'aprobada'; }).length; A.badge('hoy', n);
  });
});
