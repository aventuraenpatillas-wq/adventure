/* Etapa 2: gastos y ganancia, reporte mensual, cupones y tarjetas de regalo, afiliados, saldo por reserva. */
admPlugin(function (A) {
  var $ = A.$, esc = A.esc, money = A.money;
  var expenses = [], coupons = [], affiliates = [], CATS = ['Gasolina', 'Mantenimiento', 'Equipo', 'Personal', 'Comida', 'Publicidad', 'Seguros', 'Permisos', 'Renta', 'Comisiones', 'Otro'];
  var SITE = 'https://www.adventureandwatersports.com';
  function paidIn(it, mk) { return it.paid && String(it.paidAt || it.updatedAt || '').slice(0, 7) === mk; }
  function m2(n) { return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  A.addNav('cupones', 'Cupones y regalos', '<path d="M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 0 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z"/><path d="M14 5v14" stroke-dasharray="2 2"/>', 'correos');
  A.addNav('afiliados', 'Afiliados', '<path d="M8 12h8M10 8H7a4 4 0 0 0 0 8h3M14 8h3a4 4 0 0 1 0 8h-3"/>', 'correos');
  A.names.cupones = 'Cupones y regalos'; A.names.afiliados = 'Afiliados';

  /* ===== Ventas: gastos, ganancia, reporte ===== */
  var vv = $('v-ventas');
  vv.querySelector('h1').textContent = 'Ventas y gastos';
  var head = document.createElement('div'); head.className = 'acts'; head.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin:-8px 0 16px';
  head.innerHTML = '<select id="rep-month"></select><button class="btn ok" type="button" id="rep-open">📄 Reporte del mes</button>';
  vv.insertBefore(head, $('sales-stats'));
  var gx = document.createElement('div');
  gx.innerHTML = '<div class="stats" id="gx-kpis" style="margin-top:4px"></div>' +
    '<div class="grid g-2-1"><div class="panel"><div class="ph"><h3>Ganancia por mes</h3><span class="muted">Cobrado menos gastos · 6 meses</span></div><div id="gx-chart"></div></div>' +
    '<div class="panel"><div class="ph"><h3>Gastos por categoría</h3><span class="muted">Este mes</span></div><div id="gx-cats"></div></div></div>' +
    '<div class="panel"><div class="ph"><h3>Gastos</h3><span class="muted">Anota cada gasto para ver tu ganancia real</span></div>' +
    '<form id="gx-form" class="gx-form"><input id="gx-date" type="date" required><select id="gx-cat">' + CATS.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select>' +
    '<input id="gx-amt" type="number" min="0.01" step="0.01" placeholder="Monto $" required><input id="gx-note" maxlength="200" placeholder="Detalle (opcional)"><button class="btn ok" type="submit">＋ Agregar</button></form>' +
    '<div id="gx-list"></div></div>';
  vv.appendChild(gx);
  (function () { var ms = A.lastMonths(12).reverse(); $('rep-month').innerHTML = ms.map(function (m) { return '<option value="' + A.monthKey(m) + '">' + m.toLocaleDateString('es-PR', { month: 'long', year: 'numeric' }) + '</option>'; }).join(''); })();
  $('gx-date').value = A.todayKey();

  function loadExpenses() { return A.api('/api/admin/expenses').then(function (d) { expenses = (d.items || []).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }); }).catch(function () {}); }
  function sumExp(mk) { return expenses.filter(function (e) { return e.date.slice(0, 7) === mk; }).reduce(function (s, e) { return s + e.amount; }, 0); }
  function sumSales(mk) { return A.items().filter(function (it) { return paidIn(it, mk); }).reduce(function (s, it) { return s + Number(it.amount || 0); }, 0); }
  function renderGx() {
    var m0 = A.monthKey(new Date()), y0 = String(new Date().getFullYear());
    var sm = sumSales(m0), em = sumExp(m0);
    var sy = A.items().filter(function (it) { return it.paid && String(it.paidAt || '').slice(0, 4) === y0; }).reduce(function (s, it) { return s + Number(it.amount || 0); }, 0);
    var ey = expenses.filter(function (e) { return e.date.slice(0, 4) === y0; }).reduce(function (s, e) { return s + e.amount; }, 0);
    $('gx-kpis').innerHTML = '<div class="stat"><b style="color:var(--red)">' + money(em) + '</b><span>Gastos este mes</span></div><div class="stat"><b style="color:' + (sm - em >= 0 ? 'var(--grn)' : 'var(--red)') + '">' + money(sm - em) + '</b><span>Ganancia este mes</span></div>' +
      '<div class="stat"><b>' + money(ey) + '</b><span>Gastos ' + y0 + '</span></div><div class="stat"><b style="color:' + (sy - ey >= 0 ? 'var(--grn)' : 'var(--red)') + '">' + money(sy - ey) + '</b><span>Ganancia ' + y0 + '</span></div>';
    var ms = A.lastMonths(6);
    A.vbarChart($('gx-chart'), ms.map(function (m) { return A.MES[m.getMonth()]; }), ms.map(function (m) { var k = A.monthKey(m); return Math.max(0, sumSales(k) - sumExp(k)); }), { money: true });
    var byCat = {}; expenses.filter(function (e) { return e.date.slice(0, 7) === m0; }).forEach(function (e) { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
    var keys = Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; }), mx = Math.max.apply(null, [1].concat(keys.map(function (k) { return byCat[k]; })));
    $('gx-cats').innerHTML = keys.length ? keys.map(function (k) { return '<div class="bar"><span class="lbl">' + esc(k) + '</span><span class="track"><span class="fill" style="width:' + Math.round(byCat[k] / mx * 100) + '%;background:var(--red)"></span></span><span class="n">' + money(byCat[k]) + '</span></div>'; }).join('') : '<p class="muted">Sin gastos este mes.</p>';
    $('gx-list').innerHTML = expenses.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Fecha</th><th>Categoría</th><th>Detalle</th><th>Monto</th><th></th></tr></thead><tbody>' + expenses.slice(0, 200).map(function (e) {
      return '<tr><td>' + esc(e.date) + '</td><td><span class="tagc">' + esc(e.category) + '</span></td><td>' + esc(e.note) + '</td><td><b>' + m2(e.amount) + '</b></td><td style="text-align:right"><button class="ib" type="button" data-gxdel="' + esc(e.id) + '" title="Borrar">×</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty">Aún no anotas gastos.</div>';
  }
  $('gx-form').addEventListener('submit', function (e) {
    e.preventDefault();
    A.api('/api/admin/expenses', { item: { date: $('gx-date').value, category: $('gx-cat').value, amount: $('gx-amt').value, note: $('gx-note').value } })
      .then(function (d) { expenses = d.items.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }); $('gx-amt').value = ''; $('gx-note').value = ''; renderGx(); A.toast('Gasto anotado'); }).catch(function (er) { A.toast(er.message); });
  });
  $('gx-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-gxdel]'); if (!b || !confirm('¿Borrar este gasto?')) return;
    A.api('/api/admin/expenses', { action: 'delete', id: b.getAttribute('data-gxdel') }).then(function (d) { expenses = d.items; renderGx(); A.toast('Gasto borrado'); }).catch(function (er) { A.toast(er.message); });
  });

  /* Reporte mensual imprimible */
  $('rep-open').addEventListener('click', function () {
    var mk = $('rep-month').value, d0 = new Date(mk + '-01T12:00:00'), title = d0.toLocaleDateString('es-PR', { month: 'long', year: 'numeric' });
    var paid = A.items().filter(function (it) { return paidIn(it, mk); }), ex = expenses.filter(function (e) { return e.date.slice(0, 7) === mk; });
    var reqs = A.items().filter(function (it) { return String(it.createdAt).slice(0, 7) === mk; });
    var tours = A.items().filter(function (it) { return String(it.date).slice(0, 7) === mk && it.status === 'aprobada'; });
    var sales = paid.reduce(function (s, it) { return s + Number(it.amount || 0); }, 0), exp = ex.reduce(function (s, e) { return s + e.amount; }, 0);
    var invs = (A.invoices() || []).filter(function (x) { return x.status !== 'anulada' && String(x.date).slice(0, 7) === mk; });
    var ivu = invs.reduce(function (s, x) { return s + Number(x.ivu || 0); }, 0);
    var byTour = {}; paid.forEach(function (it) { var t = byTour[it.tour] || (byTour[it.tour] = { n: 0, g: 0, s: 0 }); t.n++; t.g += Number(it.guests) || 0; t.s += Number(it.amount) || 0; });
    var byCat = {}; ex.forEach(function (e) { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
    var row = function (c) { return '<tr>' + c.map(function (x, i) { return '<td' + (i ? ' class="r"' : '') + '>' + esc(x) + '</td>'; }).join('') + '</tr>'; };
    var html = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Reporte ' + esc(title) + '</title><style>body{font-family:Inter,Arial,sans-serif;color:#0F172A;margin:0;background:#EEF2F4}.s{max-width:820px;margin:20px auto;background:#fff;border-radius:16px;overflow:hidden}' +
      '.h{background:#0B2530;color:#fff;padding:24px 32px;display:flex;justify-content:space-between;align-items:center}.h img{height:70px}.h h1{margin:0;color:#F7B733;font-size:26px}.b{padding:24px 32px}' +
      '.k{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:22px}.k div{background:#F4F8F9;border-radius:12px;padding:12px}.k b{display:block;font-size:20px}.k span{font-size:12px;color:#5B7079}' +
      'h2{font-size:15px;margin:22px 0 8px}table{width:100%;border-collapse:collapse;font-size:13px}th{text-align:left;font-size:11px;text-transform:uppercase;color:#5B7079;background:#F4F8F9;padding:8px}td{padding:8px;border-bottom:1px solid #E3EAED}.r{text-align:right}' +
      '.p{position:fixed;top:14px;right:14px;background:#145A34;color:#F7B733;border:0;border-radius:999px;padding:10px 16px;font-weight:700;cursor:pointer}@media print{body{background:#fff}.p{display:none}.s{margin:0;border-radius:0}.h,.k div,th{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>' +
      '<button class="p" onclick="window.print()">🖨 Imprimir o guardar PDF</button><div class="s"><div class="h"><img src="' + location.origin + '/img/logo-sm.webp" alt=""><div style="text-align:right"><h1>Reporte mensual</h1><div style="text-transform:capitalize">' + esc(title) + '</div></div></div><div class="b">' +
      '<div class="k"><div><b>' + m2(sales) + '</b><span>Cobrado</span></div><div><b>' + m2(exp) + '</b><span>Gastos</span></div><div><b>' + m2(sales - exp) + '</b><span>Ganancia</span></div><div><b>' + m2(ivu) + '</b><span>IVU facturado</span></div>' +
      '<div><b>' + reqs.length + '</b><span>Solicitudes recibidas</span></div><div><b>' + tours.length + '</b><span>Salidas aprobadas</span></div><div><b>' + tours.reduce(function (s, it) { return s + (Number(it.guests) || 0); }, 0) + '</b><span>Personas atendidas</span></div><div><b>' + invs.length + '</b><span>Facturas</span></div></div>' +
      '<h2>Ventas por tour</h2><table><thead><tr><th>Tour</th><th class="r">Reservas</th><th class="r">Personas</th><th class="r">Cobrado</th></tr></thead><tbody>' + (Object.keys(byTour).sort(function (a, b) { return byTour[b].s - byTour[a].s; }).map(function (k) { return row([k, byTour[k].n, byTour[k].g, m2(byTour[k].s)]); }).join('') || '<tr><td colspan="4">Sin ventas registradas.</td></tr>') + '</tbody></table>' +
      '<h2>Gastos por categoría</h2><table><thead><tr><th>Categoría</th><th class="r">Monto</th></tr></thead><tbody>' + (Object.keys(byCat).map(function (k) { return row([k, m2(byCat[k])]); }).join('') || '<tr><td colspan="2">Sin gastos.</td></tr>') + '</tbody></table>' +
      '<h2>Detalle de cobros</h2><table><thead><tr><th>Fecha cobro</th><th>Cliente</th><th>Tour</th><th class="r">Monto</th></tr></thead><tbody>' + (paid.map(function (it) { return row([String(it.paidAt || '').slice(0, 10), it.name, it.tour, m2(it.amount)]); }).join('') || '<tr><td colspan="4">—</td></tr>') + '</tbody></table>' +
      '<p style="color:#5B7079;font-size:12px;margin-top:22px">Generado el ' + new Date().toLocaleString('es-PR') + ' · Adventure and Water Sports. Incluye solo las reservas directas marcadas como pagadas y los gastos anotados en el panel.</p></div></div></body></html>';
    var w = window.open('', '_blank'); if (!w) { A.toast('Permite ventanas emergentes para ver el reporte'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  });

  /* ===== Saldo, cupón y afiliado en cada reserva ===== */
  function affName(id) { var a = affiliates.filter(function (x) { return x.id === id; })[0]; return a ? a.name : ''; }
  A.cardExtras.push(function (it) {
    var out = '';
    if (it.coupon) out += '<p class="res-note">🏷 <b>' + esc(it.coupon.code) + '</b> · ' + esc(it.coupon.label || '') + '</p>';
    if (it.affiliate) out += '<p class="res-note">🤝 Vino por: <b>' + esc(affName(it.affiliate) || 'afiliado') + '</b></p>';
    if (it.status === 'aprobada') {
      var bal = it.total ? Math.max(0, Math.round((it.total - (it.amount || 0)) * 100) / 100) : null;
      out += '<div class="paybox"><span class="muted" style="font-size:13px;font-weight:600">Precio total</span><input class="amt" type="number" min="0" step="0.01" placeholder="Total $" data-total="' + esc(it.id) + '" value="' + (it.total != null ? esc(it.total) : '') + '"><button class="btn no" type="button" data-totsave="' + esc(it.id) + '">Guardar total</button>' +
        (bal !== null ? (bal > 0 ? '<span class="badge pendiente">Saldo ' + m2(bal) + '</span>' : '<span class="badge aprobada">Sin saldo</span>') : '<span class="muted" style="font-size:12px">Pon el total para llevar depósito y saldo</span>') + '</div>';
    }
    return out;
  });
  $('list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-totsave]'); if (!b) return;
    var id = b.getAttribute('data-totsave'), it = A.items().filter(function (x) { return x.id === id; })[0], v = document.querySelector('[data-total="' + id + '"]').value;
    A.api('/api/admin/update', { id: id, status: it.status, total: v === '' ? '' : v }).then(function () { A.toast('Total guardado'); A.load(); }).catch(function (er) { A.toast(er.message); });
  });

  /* ===== Cupones y tarjetas de regalo ===== */
  A.addSection('<section id="v-cupones" class="hidden"><div class="pagehead"><div><h1>Cupones y tarjetas de regalo</h1><p class="sub">Los clientes escriben el código en “Reservar directo”. Las tarjetas de regalo se descuentan cuando cobras.</p></div>' +
    '<div class="acts"><button class="btn no" type="button" id="cp-newgift">🎁 Nueva tarjeta de regalo</button><button class="btn ok" type="button" id="cp-new">＋ Nuevo cupón</button></div></div>' +
    '<div class="stats" id="cp-kpis"></div><div class="chips" id="cp-tabs"><button type="button" data-cpt="cupones" class="on">Cupones</button><button type="button" data-cpt="regalos">Tarjetas de regalo</button></div><div id="cp-list"></div></section>');
  A.addBody('<div id="cp-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="cp-title"><form class="modal-card" id="cp-form"><div class="modal-head"><h3 id="cp-title">Cupón</h3><button class="x" type="button" id="cp-close" aria-label="Cerrar">×</button></div>' +
    '<div class="modal-body"><label>Código<input id="cp-code" maxlength="24" style="text-transform:uppercase" placeholder="VERANO10"></label><label>Tipo<select id="cp-type"><option value="percent">% de descuento</option><option value="fixed">$ de descuento</option><option value="gift">Tarjeta de regalo</option></select></label>' +
    '<label id="cp-vlbl">Valor<input id="cp-value" type="number" min="0.01" step="0.01" required></label><label>Vence (opcional)<input id="cp-exp" type="date"></label>' +
    '<label class="cp-c">Máximo de usos (0 = sin límite)<input id="cp-max" type="number" min="0" step="1" value="0"></label>' +
    '<label class="cp-g">Lo compró<input id="cp-buyer" maxlength="120"></label><label class="cp-g">Para<input id="cp-to" maxlength="120"></label><label class="cp-g full">Mensaje en la tarjeta<input id="cp-msg" maxlength="300"></label>' +
    '<label class="full">Nota interna<input id="cp-note" maxlength="200"></label><label class="full"><span class="switch"><input id="cp-active" type="checkbox" checked> Activo</span></label></div>' +
    '<div class="modal-foot"><button class="btn no hidden" type="button" id="cp-del" style="color:var(--red)">Borrar</button><span class="err" id="cp-err"></span><button class="btn ok" type="submit">Guardar</button></div></form></div>');
  var cpTab = 'cupones', cpEdit = null;
  function loadCoupons() { return A.api('/api/admin/coupons').then(function (d) { coupons = d.items || []; }).catch(function () {}); }
  function usesOf(code) { return A.items().filter(function (it) { return it.coupon && it.coupon.code === code; }); }
  function renderCoupons() {
    var cs = coupons.filter(function (c) { return c.type !== 'gift'; }), gs = coupons.filter(function (c) { return c.type === 'gift'; });
    var out = gs.reduce(function (s, g) { return s + (g.balance || 0); }, 0), sold = gs.reduce(function (s, g) { return s + (g.value || 0); }, 0);
    $('cp-kpis').innerHTML = '<div class="stat"><b>' + cs.filter(function (c) { return c.active; }).length + '</b><span>Cupones activos</span></div><div class="stat"><b>' + cs.reduce(function (s, c) { return s + (c.uses || 0); }, 0) + '</b><span>Veces usados</span></div><div class="stat"><b>' + gs.length + '</b><span>Tarjetas de regalo</span></div><div class="stat"><b>' + m2(sold) + '</b><span>Vendido en regalos</span></div><div class="stat"><b style="color:#B7791F">' + m2(out) + '</b><span>Balance sin usar</span></div>';
    var list = cpTab === 'cupones' ? cs : gs;
    if (!list.length) { $('cp-list').innerHTML = '<div class="empty">' + (cpTab === 'cupones' ? 'Crea tu primer cupón, por ejemplo VERANO10 con 10% de descuento.' : 'Aún no hay tarjetas de regalo.') + '</div>'; return; }
    var tk = A.todayKey();
    $('cp-list').innerHTML = '<div class="tablewrap"><table class="tbl"><thead><tr><th>Código</th><th>' + (cpTab === 'cupones' ? 'Descuento' : 'Valor / balance') + '</th><th>' + (cpTab === 'cupones' ? 'Usos' : 'Para') + '</th><th>Vence</th><th>Estado</th><th></th></tr></thead><tbody>' + list.map(function (c) {
      var exp = c.expires && c.expires < tk, st = !c.active ? ['Inactivo', 'rechazada'] : exp ? ['Vencido', 'rechazada'] : c.type === 'gift' && !(c.balance > 0) ? ['Usada', 'cancelada'] : ['Activo', 'aprobada'];
      return '<tr data-cp="' + esc(c.id) + '"><td><strong class="mono">' + esc(c.code) + '</strong>' + (c.note ? '<div class="muted" style="font-size:12px">' + esc(c.note) + '</div>' : '') + '</td>' +
        '<td>' + (c.type === 'percent' ? c.value + '%' : c.type === 'fixed' ? m2(c.value) : m2(c.value) + ' · <b>' + m2(c.balance) + '</b> queda') + '</td>' +
        '<td>' + (c.type === 'gift' ? esc(c.recipient || '—') : (c.uses || 0) + (c.maxUses ? ' de ' + c.maxUses : '')) + '</td><td>' + esc(c.expires || '—') + '</td><td><span class="badge ' + st[1] + '">' + st[0] + '</span></td>' +
        '<td style="text-align:right;white-space:nowrap">' + (c.type === 'gift' ? '<button class="btn no" type="button" data-cpa="print">🎁 Tarjeta</button> <button class="btn ok" type="button" data-cpa="redeem">Usar saldo</button> ' : '') + '<button class="btn no" type="button" data-cpa="copy">⧉</button> <button class="btn no" type="button" data-cpa="edit">✎</button></td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function openCp(c, type) {
    cpEdit = c; type = c ? c.type : type;
    $('cp-title').textContent = c ? 'Editar ' + c.code : type === 'gift' ? 'Nueva tarjeta de regalo' : 'Nuevo cupón'; $('cp-err').textContent = '';
    $('cp-code').value = c ? c.code : ''; $('cp-code').placeholder = type === 'gift' ? 'Se crea solo si lo dejas vacío' : 'VERANO10';
    $('cp-type').value = type; $('cp-type').disabled = !!c; $('cp-value').value = c ? c.value : ''; $('cp-value').disabled = !!(c && type === 'gift');
    $('cp-exp').value = c ? c.expires : ''; $('cp-max').value = c ? c.maxUses || 0 : 0; $('cp-note').value = c ? c.note : ''; $('cp-active').checked = c ? c.active : true;
    $('cp-buyer').value = c ? c.buyer || '' : ''; $('cp-to').value = c ? c.recipient || '' : ''; $('cp-msg').value = c ? c.message || '' : '';
    $('cp-del').classList.toggle('hidden', !c); cpType(); $('cp-modal').classList.remove('hidden');
  }
  function cpType() { var g = $('cp-type').value === 'gift'; [].forEach.call(document.querySelectorAll('.cp-g'), function (e) { e.classList.toggle('hidden', !g); }); [].forEach.call(document.querySelectorAll('.cp-c'), function (e) { e.classList.toggle('hidden', g); }); $('cp-vlbl').firstChild.textContent = $('cp-type').value === 'percent' ? 'Porcentaje (%)' : 'Monto ($)'; }
  $('cp-type').addEventListener('change', cpType);
  $('cp-new').addEventListener('click', function () { openCp(null, 'percent'); });
  $('cp-newgift').addEventListener('click', function () { openCp(null, 'gift'); });
  $('cp-close').addEventListener('click', function () { $('cp-modal').classList.add('hidden'); });
  $('cp-modal').addEventListener('click', function (e) { if (e.target === $('cp-modal')) $('cp-modal').classList.add('hidden'); });
  $('cp-tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-cpt]'); if (!b) return; cpTab = b.getAttribute('data-cpt'); [].forEach.call($('cp-tabs').querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); }); renderCoupons(); });
  $('cp-form').addEventListener('submit', function (e) {
    e.preventDefault();
    A.api('/api/admin/coupons', { item: { id: cpEdit && cpEdit.id, code: $('cp-code').value, type: $('cp-type').value, value: $('cp-value').value, expires: $('cp-exp').value, maxUses: $('cp-max').value, note: $('cp-note').value, active: $('cp-active').checked, buyer: $('cp-buyer').value, recipient: $('cp-to').value, message: $('cp-msg').value } })
      .then(function (d) { coupons = d.items; cpTab = $('cp-type').value === 'gift' ? 'regalos' : 'cupones'; [].forEach.call($('cp-tabs').querySelectorAll('button'), function (x) { x.classList.toggle('on', x.getAttribute('data-cpt') === cpTab); }); renderCoupons(); $('cp-modal').classList.add('hidden'); A.toast('Guardado'); })
      .catch(function (er) { $('cp-err').textContent = er.message; });
  });
  $('cp-del').addEventListener('click', function () { if (!cpEdit || !confirm('¿Borrar ' + cpEdit.code + '? Ya no se podrá usar.')) return; A.api('/api/admin/coupons', { action: 'delete', id: cpEdit.id }).then(function (d) { coupons = d.items; renderCoupons(); $('cp-modal').classList.add('hidden'); A.toast('Borrado'); }).catch(function (er) { A.toast(er.message); }); });
  $('cp-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cpa]'); if (!b) return; var c = coupons.filter(function (x) { return x.id === b.closest('[data-cp]').getAttribute('data-cp'); })[0]; if (!c) return; var a = b.getAttribute('data-cpa');
    if (a === 'edit') return openCp(c);
    if (a === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(c.code) : Promise.reject()).then(function () { A.toast('Código copiado'); }).catch(function () { prompt('Código:', c.code); }); return; }
    if (a === 'redeem') {
      var v = prompt('¿Cuánto usar de la tarjeta ' + c.code + '? Balance: ' + m2(c.balance), Math.min(c.balance, 0) || ''); if (!v) return;
      A.api('/api/admin/coupons', { action: 'redeem', id: c.id, amount: v, note: 'Usado en reserva' }).then(function (d) { coupons = d.items; renderCoupons(); A.toast('Se descontaron $' + Number(v).toFixed(2)); }).catch(function (er) { A.toast(er.message); }); return;
    }
    if (a === 'print') {
      var w = window.open('', '_blank'); if (!w) { A.toast('Permite ventanas emergentes'); return; }
      w.document.open(); w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Tarjeta de regalo ' + esc(c.code) + '</title><style>body{margin:0;background:#EEF2F4;font-family:Inter,Arial,sans-serif;display:flex;justify-content:center;padding:30px}' +
        '.c{width:640px;max-width:100%;background:#0B2530;color:#fff;border-radius:24px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.25)}.t{padding:30px;display:flex;justify-content:space-between;align-items:center}.t img{height:90px}.a{font-size:46px;font-weight:900;color:#F7B733}' +
        '.m{background:#fff;color:#0F172A;padding:26px 30px}.k{font-family:ui-monospace,Menlo,monospace;font-size:24px;letter-spacing:.08em;background:#F4F8F9;border:2px dashed #145A34;border-radius:12px;padding:10px 16px;display:inline-block;margin:8px 0}' +
        '.p{position:fixed;top:14px;right:14px;background:#145A34;color:#F7B733;border:0;border-radius:999px;padding:10px 16px;font-weight:700;cursor:pointer}@media print{body{background:#fff}.p{display:none}.c{box-shadow:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>' +
        '<button class="p" onclick="window.print()">🖨 Imprimir o guardar PDF</button><div class="c"><div class="t"><img src="' + location.origin + '/img/logo-sm.webp" alt=""><div style="text-align:right"><div style="letter-spacing:.12em;font-size:13px;color:#CFE3E6">TARJETA DE REGALO</div><div class="a">' + m2(c.value) + '</div></div></div>' +
        '<div class="m">' + (c.recipient ? '<div style="font-size:18px">Para: <b>' + esc(c.recipient) + '</b></div>' : '') + (c.buyer ? '<div style="color:#5B7079">De: ' + esc(c.buyer) + '</div>' : '') + (c.message ? '<p style="font-size:16px;font-style:italic">“' + esc(c.message) + '”</p>' : '') +
        '<div style="margin-top:10px;color:#5B7079;font-size:13px">Tu código</div><div class="k">' + esc(c.code) + '</div>' +
        '<p style="font-size:13px;color:#5B7079">Úsalo en adventureandwatersports.com → Reservar directo, o muéstralo al reservar por WhatsApp (787-710-4297).' + (c.expires ? ' Vence el ' + esc(c.expires) + '.' : '') + '</p></div></div></body></html>');
      w.document.close();
    }
  });

  /* ===== Afiliados ===== */
  A.addSection('<section id="v-afiliados" class="hidden"><div class="pagehead"><div><h1>Afiliados</h1><p class="sub">Hoteles, guías o amigos que te mandan clientes. Cada uno tiene su enlace; las reservas que llegan por él se le cuentan solas.</p></div>' +
    '<div class="acts"><button class="btn ok" type="button" id="af-new">＋ Nuevo afiliado</button></div></div><div class="stats" id="af-kpis"></div><div id="af-list"></div></section>');
  A.addBody('<div id="af-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="af-title"><form class="modal-card" id="af-form"><div class="modal-head"><h3 id="af-title">Afiliado</h3><button class="x" type="button" id="af-close" aria-label="Cerrar">×</button></div>' +
    '<div class="modal-body"><label class="full">Nombre<input id="af-name" required maxlength="100" placeholder="Hotel Palmas"></label><label>Código del enlace<input id="af-code" required maxlength="20" style="text-transform:uppercase" placeholder="PALMAS"></label><label>Comisión (%)<input id="af-pct" type="number" min="0" max="100" step="0.5" value="10" required></label>' +
    '<label>Contacto<input id="af-contact" maxlength="120"></label><label>Teléfono<input id="af-phone" maxlength="40"></label><label class="full">Correo<input id="af-email" type="email" maxlength="120"></label><label class="full"><span class="switch"><input id="af-active" type="checkbox" checked> Activo</span></label></div>' +
    '<div class="modal-foot"><button class="btn no hidden" type="button" id="af-del" style="color:var(--red)">Borrar</button><span class="err" id="af-err"></span><button class="btn ok" type="submit">Guardar</button></div></form></div>');
  var afEdit = null;
  function loadAff() { return A.api('/api/admin/affiliates').then(function (d) { affiliates = d.items || []; }).catch(function () {}); }
  function afStats(a) {
    var its = A.items().filter(function (it) { return it.affiliate === a.id; }), sales = its.filter(function (it) { return it.paid; }).reduce(function (s, it) { return s + Number(it.amount || 0); }, 0);
    var com = Math.round(sales * a.pct) / 100, paid = (a.payouts || []).reduce(function (s, p) { return s + p.amount; }, 0);
    return { n: its.length, sales: sales, com: com, paid: paid, owe: Math.max(0, Math.round((com - paid) * 100) / 100) };
  }
  function renderAff() {
    var tot = affiliates.map(afStats);
    $('af-kpis').innerHTML = '<div class="stat"><b>' + affiliates.filter(function (a) { return a.active; }).length + '</b><span>Afiliados activos</span></div><div class="stat"><b>' + tot.reduce(function (s, x) { return s + x.n; }, 0) + '</b><span>Reservas traídas</span></div><div class="stat"><b>' + m2(tot.reduce(function (s, x) { return s + x.sales; }, 0)) + '</b><span>Ventas por afiliados</span></div><div class="stat"><b style="color:#B7791F">' + m2(tot.reduce(function (s, x) { return s + x.owe; }, 0)) + '</b><span>Comisiones por pagar</span></div>';
    $('af-list').innerHTML = affiliates.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Afiliado</th><th>Enlace</th><th>Reservas</th><th>Ventas</th><th>Comisión</th><th>Por pagar</th><th></th></tr></thead><tbody>' + affiliates.map(function (a, i) {
      var s = tot[i];
      return '<tr data-af="' + esc(a.id) + '"><td><strong>' + esc(a.name) + '</strong>' + (a.active ? '' : ' <span class="tagc">Inactivo</span>') + '<div class="muted" style="font-size:12px">' + esc([a.contact, a.phone].filter(Boolean).join(' · ')) + '</div></td>' +
        '<td><span class="mono" style="font-size:12px">?ref=' + esc(a.code) + '</span></td><td>' + s.n + '</td><td>' + m2(s.sales) + '</td><td>' + a.pct + '% · ' + m2(s.com) + '</td><td><b style="color:' + (s.owe ? '#B7791F' : 'inherit') + '">' + m2(s.owe) + '</b>' + (s.paid ? '<div class="muted" style="font-size:11px">Pagado ' + m2(s.paid) + '</div>' : '') + '</td>' +
        '<td style="text-align:right;white-space:nowrap"><button class="btn no" type="button" data-afa="link">🔗 Enlace</button> ' + (s.owe ? '<button class="btn ok" type="button" data-afa="pay">Registrar pago</button> ' : '') + '<button class="btn no" type="button" data-afa="edit">✎</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="empty">Agrega un afiliado y compártele su enlace. Cuando un cliente reserve desde ese enlace, se le cuenta aquí.</div>';
  }
  function openAf(a) {
    afEdit = a; $('af-title').textContent = a ? 'Editar ' + a.name : 'Nuevo afiliado'; $('af-err').textContent = '';
    $('af-name').value = a ? a.name : ''; $('af-code').value = a ? a.code : ''; $('af-pct').value = a ? a.pct : 10; $('af-contact').value = a ? a.contact : ''; $('af-phone').value = a ? a.phone : ''; $('af-email').value = a ? a.email : ''; $('af-active').checked = a ? a.active : true;
    $('af-del').classList.toggle('hidden', !a); $('af-modal').classList.remove('hidden');
  }
  $('af-new').addEventListener('click', function () { openAf(null); });
  $('af-close').addEventListener('click', function () { $('af-modal').classList.add('hidden'); });
  $('af-modal').addEventListener('click', function (e) { if (e.target === $('af-modal')) $('af-modal').classList.add('hidden'); });
  $('af-form').addEventListener('submit', function (e) {
    e.preventDefault();
    A.api('/api/admin/affiliates', { item: { id: afEdit && afEdit.id, name: $('af-name').value, code: $('af-code').value, pct: $('af-pct').value, contact: $('af-contact').value, phone: $('af-phone').value, email: $('af-email').value, active: $('af-active').checked, payouts: afEdit ? afEdit.payouts : [] } })
      .then(function (d) { affiliates = d.items; renderAff(); $('af-modal').classList.add('hidden'); A.toast('Guardado'); }).catch(function (er) { $('af-err').textContent = er.message; });
  });
  $('af-del').addEventListener('click', function () { if (!afEdit || !confirm('¿Borrar a ' + afEdit.name + '? Sus reservas pasadas no cambian.')) return; A.api('/api/admin/affiliates', { action: 'delete', id: afEdit.id }).then(function (d) { affiliates = d.items; renderAff(); $('af-modal').classList.add('hidden'); }).catch(function (er) { A.toast(er.message); }); });
  $('af-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-afa]'); if (!b) return; var a = affiliates.filter(function (x) { return x.id === b.closest('[data-af]').getAttribute('data-af'); })[0]; if (!a) return; var act = b.getAttribute('data-afa');
    if (act === 'edit') return openAf(a);
    if (act === 'link') { var url = SITE + '/?ref=' + a.code; (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { A.toast('Enlace copiado: ' + url); }).catch(function () { prompt('Enlace del afiliado:', url); }); return; }
    if (act === 'pay') {
      var s = afStats(a), v = prompt('¿Cuánto le pagaste a ' + a.name + '? Le debes ' + m2(s.owe), s.owe); if (!v) return;
      var payouts = (a.payouts || []).concat([{ date: A.todayKey(), amount: Number(v), note: 'Pago de comisión' }]);
      A.api('/api/admin/affiliates', { item: { id: a.id, name: a.name, code: a.code, pct: a.pct, contact: a.contact, phone: a.phone, email: a.email, active: a.active, payouts: payouts } }).then(function (d) { affiliates = d.items; renderAff(); A.toast('Pago registrado'); }).catch(function (er) { A.toast(er.message); });
    }
  });

  A.views.ventas = function () { loadExpenses().then(renderGx); };
  A.views.cupones = function () { loadCoupons().then(renderCoupons); };
  A.views.afiliados = function () { loadAff().then(renderAff); };
  A.onLoad.push(function () { if (!affiliates.length) loadAff().then(function () { if (A.items().some(function (it) { return it.affiliate; })) A.render(); }); });
});
