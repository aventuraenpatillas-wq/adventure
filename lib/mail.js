// Correos automáticos: plantillas, flujo antes/durante/después y bandeja de salida.
// Envío real con Resend si existe RESEND_API_KEY; si no, todo queda como borrador.
const crypto = require('crypto');
const { put, list, get } = require('@vercel/blob');
const { readJson, writeJson } = require('./store');
const { clientUrl, code } = require('./clientlink');

const SITE = 'https://www.adventureandwatersports.com';

const DEFAULT_FLOWS = {
  recibida: {
    stage: 'antes', label: 'Solicitud recibida', when: 'Al llegar una solicitud desde la web', enabled: true, mode: 'auto',
    subject: 'Recibimos tu solicitud: {tour} el {fecha}',
    body: 'Hola {nombre},\n\n¡Gracias por escogernos! Recibimos tu solicitud para {tour} el {fecha} ({hora}) para {personas} persona(s).\n\nLa revisamos y te confirmamos muy pronto por WhatsApp o por este correo, junto con las instrucciones de pago.\n\nTu código de reserva: {codigo}\nVe el estado de tu reserva aquí: {enlace_reserva}\n\nSi tienes preguntas, escríbenos al WhatsApp 787-710-4297.\n\n— Adventure and Water Sports\nPatillas, Puerto Rico',
  },
  aviso_admin: {
    stage: 'antes', label: 'Aviso para ti', when: 'Al llegar una solicitud (te llega a ti)', enabled: true, mode: 'auto', toAdmin: true,
    subject: 'Nueva solicitud: {tour} · {fecha} · {nombre}',
    body: 'Nueva solicitud de reserva directa.\n\nTour: {tour}\nFecha: {fecha} ({hora})\nPersonas: {personas}\nCliente: {nombre}\nTeléfono: {telefono}\nCorreo: {correo}\nNotas: {notas}\n\nApruébala en el panel: ' + SITE + '/admin.html',
  },
  aprobada: {
    stage: 'antes', label: 'Reserva confirmada', when: 'Al aprobar una reserva', enabled: true, mode: 'draft',
    subject: '¡Confirmada! {tour} el {fecha}',
    body: 'Hola {nombre},\n\n¡Tu reserva está confirmada!\n\nTour: {tour}\nFecha: {fecha} ({hora})\nPersonas: {personas}\nPunto de encuentro: Villa Pesquera, El Bajo, Patillas.\n\nPago: {pago} Precios más IVU 11.5%.\n\nQué traer: traje de baño, toalla, bloqueador biodegradable, agua y ganas de pasarla bien.\n\nTu reserva (código {codigo}), con opción de pedir cambios: {enlace_reserva}\n\nAntes del tour, firma la exención de responsabilidad (toma 1 minuto): {enlace_waiver}\n\nNos vemos pronto,\nAdventure and Water Sports\nWhatsApp 787-710-4297',
  },
  rechazada: {
    stage: 'antes', label: 'No hay espacio', when: 'Al rechazar una solicitud', enabled: true, mode: 'draft',
    subject: 'Sobre tu solicitud de {tour}',
    body: 'Hola {nombre},\n\nGracias por escribirnos. Lamentablemente no tenemos espacio para {tour} el {fecha}.\n\n¿Te funciona otra fecha u otro tour? Respóndenos o escríbenos por WhatsApp al 787-710-4297 y te ayudamos a encontrar la mejor opción.\n\n— Adventure and Water Sports',
  },
  cancelada: {
    stage: 'durante', label: 'Cancelación', when: 'Al cancelar una reserva (por clima u otra razón)', enabled: true, mode: 'auto',
    subject: 'Cambio en tu tour {tour} del {fecha}',
    body: 'Hola {nombre},\n\nLamentamos avisarte que tenemos que cancelar tu tour {tour} del {fecha} por {motivo}. Tu seguridad es lo primero.\n\nTe ayudamos a escoger otra fecha o te devolvemos lo que pagaste. Respóndenos o escríbenos por WhatsApp al 787-710-4297.\n\nTu reserva: {enlace_reserva}\n\n— Adventure and Water Sports',
  },
  saldo: {
    stage: 'durante', label: 'Recordatorio de saldo', when: 'Dos días antes del tour, si queda saldo por pagar', enabled: true, mode: 'auto',
    subject: 'Saldo pendiente de tu tour {tour}',
    body: 'Hola {nombre},\n\nTu tour {tour} es el {fecha}. Queda un saldo de {saldo} por pagar.\n\nPago: {pago}\n\nTu reserva: {enlace_reserva}\n\n— Adventure and Water Sports',
  },
  recordatorio: {
    stage: 'durante', label: 'Recordatorio un día antes', when: 'El día antes del tour (reservas aprobadas)', enabled: true, mode: 'auto',
    subject: 'Mañana: {tour} 🌊',
    body: 'Hola {nombre},\n\nTe recordamos que mañana {fecha} ({hora}) es tu tour {tour} para {personas} persona(s).\n\nLlega 15 minutos antes a Villa Pesquera, El Bajo, Patillas. Trae traje de baño, toalla, bloqueador biodegradable y agua.\n\nSi el clima cambia te avisamos por WhatsApp. Tu reserva: {enlace_reserva}\nSi aún no firmaste la exención: {enlace_waiver}\n\n¡Nos vemos mañana!\nAdventure and Water Sports',
  },
  dia_del_tour: {
    stage: 'durante', label: 'Mensaje el día del tour', when: 'La mañana del tour', enabled: false, mode: 'auto',
    subject: 'Hoy es el día: {tour}',
    body: 'Hola {nombre},\n\n¡Hoy es tu aventura! Te esperamos a la hora acordada ({hora}) en Villa Pesquera, El Bajo, Patillas.\n\nCualquier cosa, escríbenos al WhatsApp 787-710-4297.\n\n— Adventure and Water Sports',
  },
  factura: {
    stage: 'despues', label: 'Factura / recibo', when: 'Al crear o enviar una factura', enabled: true, mode: 'draft',
    subject: 'Tu factura {numero_factura} · Adventure and Water Sports',
    body: 'Hola {nombre},\n\nGracias por escogernos. Aquí tienes tu factura {numero_factura} por {total_factura}.\n\nVerla o guardarla en PDF: {enlace_factura}\n\nCualquier pregunta, escríbenos al WhatsApp 787-710-4297.\n\n— Adventure and Water Sports',
  },
  gracias: {
    stage: 'despues', label: 'Gracias y reseña', when: 'El día después del tour', enabled: true, mode: 'auto',
    subject: '¡Gracias por venir, {nombre}!',
    body: 'Hola {nombre},\n\n¡Gracias por acompañarnos en {tour}! Esperamos que la hayas pasado increíble.\n\n¿Nos ayudas con una reseña? Nos ayuda muchísimo:\nGoogle: {resena_google}\nTripadvisor: {resena_tripadvisor}\n\nTe esperamos en tu próxima aventura.\n— Adventure and Water Sports',
  },
};

const DEFAULT_SETTINGS = {
  adminEmail: process.env.ADMIN_EMAIL || '',
  paymentInfo: 'puedes pagar por PayPal o Zelle; te enviamos los datos por WhatsApp.',
  fromName: 'Adventure and Water Sports',
  reviewGoogle: 'https://www.google.com/maps/place/?q=place_id:ChIJUz-7B9usHIwRxagO3rviHkA',
  reviewTripadvisor: 'https://www.tripadvisor.com/Attraction_Review-g1819860-d12181741-Reviews-Adventure_and_Water_Sports_Inc-Patillas_Puerto_Rico.html',
};

async function loadConfig() {
  const cfg = await readJson('config/automations.json', {});
  const flows = {};
  Object.keys(DEFAULT_FLOWS).forEach((k) => { flows[k] = { ...DEFAULT_FLOWS[k], ...((cfg.flows || {})[k] || {}) }; });
  return { flows, settings: { ...DEFAULT_SETTINGS, ...(cfg.settings || {}) } };
}

async function saveConfig(cfg) { await writeJson('config/automations.json', cfg); }

function fmtDate(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d || ''))) return String(d || '');
  return new Date(d + 'T12:00:00Z').toLocaleDateString('es-PR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

function vars(item, settings) {
  return {
    nombre: (item.name || '').split(' ')[0] || item.name || '', nombre_completo: item.name || '',
    tour: item.tour || '', fecha: fmtDate(item.date), hora: item.time || 'hora por confirmar',
    personas: String(item.guests || ''), telefono: item.phone || '', correo: item.email || '', notas: item.notes || '—',
    monto: item.amount != null ? '$' + item.amount : '', codigo: code(item.id), enlace_reserva: item.id ? clientUrl(item.id) : '', enlace_waiver: item.id ? clientUrl(item.id).replace('/mi-reserva.html', '/waiver.html') : '', pago: settings.paymentInfo || '', resena_google: settings.reviewGoogle, resena_tripadvisor: settings.reviewTripadvisor,
  };
}

function fill(text, v) { return String(text || '').replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)); }

function htmlBody(text) {
  const esc = String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const linked = esc.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0A7A5E">$1</a>').replace(/\n/g, '<br>');
  return '<div style="background:#F4F6F8;padding:24px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:560px;margin:auto;background:#FFFFFF;border-radius:14px;overflow:hidden">' +
    '<div style="background:#0B0D10;padding:18px;text-align:center"><img src="' + SITE + '/img/logo-sm.png" alt="Adventure and Water Sports" width="180" style="width:180px;height:auto"></div>' +
    '<div style="padding:24px;color:#0F172A;font-size:15px;line-height:1.6">' + linked + '</div>' +
    '<div style="padding:14px 24px;background:#F7F8FA;color:#64748B;font-size:12px">Adventure and Water Sports · Patillas, Puerto Rico · WhatsApp 787-710-4297</div></div></div>';
}

function canSend() { return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM); }

async function sendNow(msg) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: msg.fromName + ' <' + process.env.EMAIL_FROM + '>', to: [msg.to], subject: msg.subject, text: msg.body, html: htmlBody(msg.body), reply_to: msg.replyTo || undefined }),
  });
  if (!r.ok) throw new Error('Resend ' + r.status + ': ' + (await r.text()).slice(0, 200));
}

async function saveOutbox(msg) {
  await put('outbox/' + msg.id + '.json', JSON.stringify(msg), { access: 'private', contentType: 'application/json', allowOverwrite: true });
}

// Crea el correo de un flujo para una reserva. Lo envía si está en modo auto y hay proveedor; si no, queda como borrador.
async function runFlow(key, item, opts) {
  opts = opts || {};
  const { flows, settings } = await loadConfig();
  const f = flows[key];
  if (!f || (!f.enabled && !opts.force)) return null;
  const to = f.toAdmin ? settings.adminEmail : item.email;
  if (!to) return null;
  const v = { ...vars(item, settings), ...(opts.vars || {}) };
  const msg = {
    id: Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
    flow: key, label: f.label, requestId: item.id || null, to, fromName: settings.fromName, replyTo: settings.adminEmail,
    subject: fill(opts.subject || f.subject, v), body: fill(opts.body || f.body, v),
    createdAt: new Date().toISOString(), status: 'borrador',
  };
  if (opts.to) msg.to = opts.to;
  if ((f.mode === 'auto' || opts.sendNow) && !opts.draftOnly && canSend()) {
    try { await sendNow(msg); msg.status = 'enviado'; msg.sentAt = new Date().toISOString(); }
    catch (e) { msg.status = 'error'; msg.error = String(e.message || e).slice(0, 300); }
  }
  await saveOutbox(msg);
  return msg;
}

async function listOutbox() {
  const out = [];
  let cursor;
  do {
    const page = await list({ prefix: 'outbox/', cursor, limit: 1000 });
    for (const b of page.blobs) {
      try { const r = await get(b.pathname, { access: 'private' }); if (r && r.statusCode === 200) out.push(JSON.parse(await new Response(r.stream).text())); } catch (e) { /* skip */ }
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor && out.length < 2000);
  return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

module.exports = { DEFAULT_FLOWS, loadConfig, saveConfig, runFlow, sendNow, saveOutbox, listOutbox, canSend, vars, fill, fmtDate };
