/* Etapa 3: waivers firmados y campañas por correo. */
admPlugin(function (A) {
  var $ = A.$, esc = A.esc;
  var SITE = 'https://www.adventureandwatersports.com';

  A.addNav('waivers', 'Waivers', '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M9 17c1.5-2 2.5 1 4-1s2 0 3 0"/>', 'facturas');
  A.addNav('campanas', 'Campañas', '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>', 'correos');
  A.names.waivers = 'Waivers'; A.names.campanas = 'Campañas';

  /* ===== Waivers ===== */
  function wLink(it) { return it.clientLink ? it.clientLink.replace('/mi-reserva.html', '/waiver.html') : ''; }
  function wBadge(it) { return it.waiverSignedAt ? '<span class="badge aprobada">✍ Waiver ✓' + (it.waiverCount ? ' (' + it.waiverCount + ')' : '') + '</span>' : '<span class="badge pendiente">Falta waiver</span>'; }
  A.cardExtras.push(function (it) {
    if (it.status !== 'aprobada' && it.status !== 'pendiente') return '';
    return '<div class="paybox"><span class="muted" style="font-size:13px;font-weight:600">Exención</span>' + wBadge(it) +
      (it.waiverSignedAt ? '<button class="btn no" type="button" data-wview="' + esc(it.id) + '">Ver firma</button>' : '<button class="btn no" type="button" data-wcopy="' + esc(it.id) + '">🔗 Copiar enlace para firmar</button>') + '</div>';
  });
  A.dayRowExtras = A.dayRowExtras || [];
  A.dayRowExtras.push(function (it) { return '<span>' + wBadge(it) + '</span>'; });

  A.addSection('<section id="v-waivers" class="hidden"><div class="pagehead"><div><h1>Waivers</h1><p class="sub">La exención de responsabilidad que cada cliente firma antes del tour. El enlace va solo en la confirmación y el recordatorio.</p></div></div>' +
    '<div class="stats" id="wv-kpis"></div>' +
    '<div class="panel" style="margin-bottom:14px"><div class="ph"><h3>Próximas salidas</h3><span class="muted">14 días</span></div><div id="wv-list"></div></div>' +
    '<details class="panel"><summary class="ph" style="cursor:pointer;margin:0"><h3>Texto del waiver</h3><span class="muted" id="wv-ver"></span></summary>' +
    '<p class="muted" style="font-size:13px">Este texto es un modelo general. Te recomendamos que lo revise un abogado en Puerto Rico. Si lo cambias, las firmas nuevas quedan con la versión nueva; las anteriores guardan el texto que firmaron.</p>' +
    '<form id="wv-form" style="display:grid;gap:10px"><label class="lbl" style="display:grid;gap:5px">Título<input id="wv-title" maxlength="200"></label><label class="lbl" style="display:grid;gap:5px">Texto<textarea id="wv-body" rows="14" maxlength="12000"></textarea></label>' +
    '<p class="muted" style="font-size:13px;margin:8px 0 0"><b>En inglés</b> · lo ven los clientes que usan el sitio en inglés. Si lo dejas vacío, ven el texto en español.</p>' +
    '<label class="lbl" style="display:grid;gap:5px">Title (English)<input id="wv-title-en" maxlength="200"></label><label class="lbl" style="display:grid;gap:5px">Text (English)<textarea id="wv-body-en" rows="10" maxlength="12000"></textarea></label>' +
    '<div style="display:flex;gap:8px"><button class="btn ok" type="submit">Guardar texto</button><button class="btn no" type="button" id="wv-reset">Volver al modelo</button></div></form></details></section>');
  A.addBody('<div id="wv-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="wv-mtitle"><div class="modal-card wide"><div class="modal-head"><h3 id="wv-mtitle">Waiver firmado</h3><button class="x" type="button" id="wv-close" aria-label="Cerrar">×</button></div><div class="modal-body one" id="wv-detail"></div>' +
    '<div class="modal-foot"><span></span><button class="btn ok" type="button" id="wv-print">🖨 Imprimir</button></div></div></div>');
  var wvText = null, wvDefaults = null;
  function renderWaivers() {
    var tk = A.todayKey(), lim = A.plusDays(14);
    var up = A.items().filter(function (it) { return it.status === 'aprobada' && it.date >= tk && it.date <= lim; }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    var ok = up.filter(function (it) { return it.waiverSignedAt; }).length, all = A.items().filter(function (it) { return it.waiverSignedAt; }).length;
    $('wv-kpis').innerHTML = '<div class="stat"><b>' + up.length + '</b><span>Salidas en 14 días</span></div><div class="stat"><b style="color:var(--grn)">' + ok + '</b><span>Firmados</span></div><div class="stat"><b style="color:' + (up.length - ok ? '#B7791F' : 'inherit') + '">' + (up.length - ok) + '</b><span>Faltan</span></div><div class="stat"><b>' + all + '</b><span>Firmas guardadas</span></div>';
    $('wv-list').innerHTML = up.length ? up.map(function (it) {
      var digits = String(it.phone || '').replace(/\D/g, ''), txt = 'Hola ' + String(it.name || '').split(' ')[0] + ', antes de tu tour ' + it.tour + ' firma la exención aquí (1 minuto): ' + wLink(it);
      return '<div class="list-row"><span class="datechip"><b>' + new Date(it.date + 'T12:00:00').getDate() + '</b><span>' + A.MES[new Date(it.date + 'T12:00:00').getMonth()] + '</span></span><span class="lr-main" style="flex:1"><strong>' + esc(it.name) + ' · ' + esc(it.tour) + '</strong><span>' + esc(it.guests) + ' persona(s) · ' + esc(it.phone) + '</span></span>' + wBadge(it) +
        (it.waiverSignedAt ? '<button class="btn no" type="button" data-wview="' + esc(it.id) + '">Ver</button>' : '<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/' + esc(digits) + '?text=' + encodeURIComponent(txt) + '">Enviar por WhatsApp</a><button class="btn no" type="button" data-wcopy="' + esc(it.id) + '">🔗</button>') + '</div>';
    }).join('') : '<div class="empty">No hay salidas aprobadas en los próximos 14 días.</div>';
  }
  function loadWaiverText() { return A.api('/api/admin/waivers').then(function (d) { wvText = d.text; wvDefaults = d.defaults; $('wv-title').value = wvText.title; $('wv-body').value = wvText.body; $('wv-title-en').value = wvText.titleEn || ''; $('wv-body-en').value = wvText.bodyEn || ''; $('wv-ver').textContent = 'Versión ' + (wvText.version || 1); }).catch(function () {}); }
  $('wv-form').addEventListener('submit', function (e) { e.preventDefault(); A.api('/api/admin/waivers', { title: $('wv-title').value, body: $('wv-body').value, titleEn: $('wv-title-en').value, bodyEn: $('wv-body-en').value }).then(function (d) { wvText = d.text; $('wv-ver').textContent = 'Versión ' + d.text.version; A.toast('Texto guardado'); }).catch(function (er) { A.toast(er.message); }); });
  $('wv-reset').addEventListener('click', function () { if (wvDefaults && confirm('¿Reemplazar el texto por el modelo original? (No se guarda hasta que toques Guardar)')) { $('wv-title').value = wvDefaults.title; $('wv-body').value = wvDefaults.body; $('wv-title-en').value = wvDefaults.titleEn || ''; $('wv-body-en').value = wvDefaults.bodyEn || ''; } });
  function onWaiverClick(e) {
    var c = e.target.closest('[data-wcopy]'), v = e.target.closest('[data-wview]');
    if (c) { var it = A.items().filter(function (x) { return x.id === c.getAttribute('data-wcopy'); })[0]; if (!it) return; var url = wLink(it); (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { A.toast('Enlace para firmar copiado'); }).catch(function () { prompt('Enlace para firmar:', url); }); }
    if (v) {
      A.api('/api/admin/waivers?id=' + encodeURIComponent(v.getAttribute('data-wview'))).then(function (d) {
        var w = d.signed; if (!w) { A.toast('No hay firma'); return; }
        $('wv-mtitle').textContent = 'Waiver · ' + w.signer;
        $('wv-detail').innerHTML = '<p style="margin:0"><b>Firmado:</b> ' + esc(new Date(w.signedAt).toLocaleString('es-PR')) + ' · versión ' + esc(w.textVersion) + '</p>' +
          '<p style="margin:0"><b>Participantes:</b> ' + w.participants.map(function (p) { return esc(p.name) + (p.minor ? ' (menor)' : ''); }).join(', ') + '</p>' + (w.phone ? '<p style="margin:0"><b>Teléfono:</b> ' + esc(w.phone) + '</p>' : '') +
          '<div style="border:1px solid var(--line);border-radius:12px;padding:12px;max-height:220px;overflow:auto;white-space:pre-line;font-size:13px"><b>' + esc(w.title) + '</b>\n\n' + esc(w.text) + '</div>' +
          '<div><span class="lbl">Firma</span><div style="border:1px solid var(--line);border-radius:12px;margin-top:6px;background:#fff"><img src="' + esc(w.signature) + '" alt="Firma" style="max-width:100%;display:block"></div></div>';
        $('wv-modal').classList.remove('hidden');
      }).catch(function (er) { A.toast(er.message); });
    }
  }
  $('list').addEventListener('click', onWaiverClick);
  $('wv-list').addEventListener('click', onWaiverClick);
  $('wv-close').addEventListener('click', function () { $('wv-modal').classList.add('hidden'); });
  $('wv-modal').addEventListener('click', function (e) { if (e.target === $('wv-modal')) $('wv-modal').classList.add('hidden'); });
  $('wv-print').addEventListener('click', function () {
    var w = window.open('', '_blank'); if (!w) return;
    w.document.open(); w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Waiver</title><style>body{font-family:Arial,sans-serif;max-width:760px;margin:30px auto;color:#0F172A;font-size:14px;line-height:1.5}img.l{height:70px}</style></head><body><img class="l" src="' + location.origin + '/img/logo-sm.png" alt="">' + $('wv-detail').innerHTML + '<script>window.onload=function(){window.print()}<\/script></body></html>'); w.document.close();
  });

  /* ===== Campañas ===== */
  A.addSection('<section id="v-campanas" class="hidden"><div class="pagehead"><div><h1>Campañas</h1><p class="sub">Correos a un grupo de clientes: ofertas, temporada, nuevos tours. Cada correo lleva tu logo y un enlace para darse de baja.</p></div></div>' +
    '<div class="grid g-2-1"><form class="panel" id="cg-form" style="display:grid;gap:12px"><div class="ph" style="margin:0"><h3>Nueva campaña</h3></div>' +
    '<label class="lbl" style="display:grid;gap:5px">¿A quién?<select id="cg-seg"><option value="todos">Todos los clientes</option><option value="vinieron">Los que ya vinieron</option><option value="recurrentes">Recurrentes (2+ reservas)</option><option value="sinresena">Vinieron y no dejaron reseña</option><option value="noregresan">No han vuelto en 6 meses</option><option value="proxima">Con reserva próxima</option><option value="cliente">Estado: cliente</option><option value="tag">Con una etiqueta…</option></select></label>' +
    '<label class="lbl hidden" id="cg-tagl" style="display:grid;gap:5px">Etiqueta<input id="cg-tag" maxlength="30" placeholder="Familia"></label>' +
    '<label class="lbl" style="display:grid;gap:5px">Asunto<input id="cg-subject" maxlength="200" placeholder="🌊 10% en tu próxima aventura, {nombre}"></label>' +
    '<label class="lbl" style="display:grid;gap:5px">Mensaje <span class="muted" style="font-weight:500">Usa {nombre} para el primer nombre</span><textarea id="cg-body" rows="9" maxlength="8000">Hola {nombre},\n\n¡Te extrañamos en el agua! Esta temporada tenemos nuevos tours por todo Puerto Rico.\n\nUsa el código VUELVE10 para 10% de descuento en Reservar directo:\nhttps://www.adventureandwatersports.com/#tours\n\nNos vemos pronto,\nAdventure and Water Sports</textarea></label>' +
    '<div class="row"><span class="muted" id="cg-count"></span><div style="display:flex;gap:8px"><button class="btn no" type="button" id="cg-test">Enviarme una prueba</button><button class="btn ok" type="submit" id="cg-send">Enviar campaña</button></div></div><span class="err" id="cg-err"></span></form>' +
    '<div class="panel"><div class="ph"><h3>Destinatarios</h3><span class="muted" id="cg-unsub"></span></div><div id="cg-preview" style="max-height:420px;overflow:auto"></div></div></div>' +
    '<div class="panel"><div class="ph"><h3>Campañas enviadas</h3></div><div id="cg-hist"></div></div></section>');
  var camp = { items: [], unsubscribed: [], canSend: false };
  function recipients() {
    var seg = $('cg-seg').value, tag = $('cg-tag').value.trim().toLowerCase(), tk = A.todayKey(), six = A.plusDays(-182);
    return A.clients().filter(function (c) {
      if (camp.unsubscribed.indexOf(c.key) >= 0) return false;
      var lastTour = c.reqs.filter(function (it) { return it.status === 'aprobada'; }).map(function (it) { return it.date; }).sort().pop() || '';
      if (seg === 'vinieron') return c.came;
      if (seg === 'recurrentes') return c.count > 1;
      if (seg === 'sinresena') return c.came && !c.reviewed;
      if (seg === 'noregresan') return c.came && lastTour < six;
      if (seg === 'proxima') return !!c.next;
      if (seg === 'cliente') return c.status === 'cliente';
      if (seg === 'tag') return !!tag && c.tags.some(function (t) { return t.toLowerCase() === tag; });
      return true;
    });
  }
  function renderCamp() {
    $('cg-tagl').classList.toggle('hidden', $('cg-seg').value !== 'tag');
    var r = recipients();
    $('cg-count').textContent = r.length + ' destinatario(s)';
    $('cg-unsub').textContent = camp.unsubscribed.length ? camp.unsubscribed.length + ' se dieron de baja (excluidos)' : '';
    $('cg-preview').innerHTML = r.length ? r.map(function (c) { return '<div class="list-row"><span class="lr-main"><strong>' + esc(c.name) + '</strong><span>' + esc(c.key) + '</span></span><span class="muted" style="font-size:12px">' + c.count + ' reserva(s)</span></div>'; }).join('') : '<div class="empty">Nadie en este grupo.</div>';
    $('cg-hist').innerHTML = camp.items.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Fecha</th><th>Asunto</th><th>Grupo</th><th>Enviados</th></tr></thead><tbody>' + camp.items.map(function (x) { return '<tr><td>' + esc(new Date(x.at).toLocaleString('es-PR', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })) + '</td><td>' + esc(x.subject) + '</td><td>' + esc(x.segment) + '</td><td><b>' + x.sent + '</b> de ' + x.total + (x.errors && x.errors.length ? ' <span class="badge rechazada">con errores</span>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">Aún no envías campañas.</div>';
    $('cg-send').disabled = !camp.canSend; $('cg-test').disabled = !camp.canSend;
    $('cg-err').textContent = camp.canSend ? '' : 'El envío de correos no está configurado en Vercel.';
  }
  ['cg-seg', 'cg-tag'].forEach(function (id) { $(id).addEventListener('input', renderCamp); $(id).addEventListener('change', renderCamp); });
  function sendCamp(test) {
    var r = recipients(), seg = $('cg-seg').options[$('cg-seg').selectedIndex].text + ($('cg-seg').value === 'tag' ? ' ' + $('cg-tag').value : '');
    if (!test && !confirm('¿Enviar "' + $('cg-subject').value + '" a ' + r.length + ' cliente(s)? No se puede deshacer.')) return;
    $('cg-err').textContent = ''; var b = test ? $('cg-test') : $('cg-send'); b.disabled = true;
    A.api('/api/admin/campaigns', { test: test, subject: $('cg-subject').value, body: $('cg-body').value, segment: seg, recipients: r.map(function (c) { return { email: c.key, name: c.name }; }) })
      .then(function (d) { A.toast(test ? 'Prueba enviada a tu correo' : 'Campaña enviada: ' + d.sent + ' de ' + d.total); if (!test) loadCamp(); })
      .catch(function (er) { $('cg-err').textContent = er.message; }).finally(function () { b.disabled = false; });
  }
  $('cg-form').addEventListener('submit', function (e) { e.preventDefault(); sendCamp(false); });
  $('cg-test').addEventListener('click', function () { sendCamp(true); });
  function loadCamp() { return A.api('/api/admin/campaigns').then(function (d) { camp = d; renderCamp(); }).catch(function (er) { A.toast(er.message); }); }

  A.views.waivers = function () { renderWaivers(); if (!wvText) loadWaiverText(); };
  A.views.campanas = function () { (A.loadCrm() || Promise.resolve()).then(loadCamp); };
  A.onLoad.push(function () {
    var tk = A.todayKey(), lim = A.plusDays(3);
    A.badge('waivers', A.items().filter(function (it) { return it.status === 'aprobada' && it.date >= tk && it.date <= lim && !it.waiverSignedAt; }).length);
  });
});
