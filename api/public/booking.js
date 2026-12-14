// Portal "Mi reserva": ver una reserva y pedir cambios o cancelación.
const { get, put } = require('@vercel/blob');
const { limited } = require('../../lib/ratelimit');
const { tokenFor, validToken, code } = require('../../lib/clientlink');
const { loadConfig, runFlow } = require('../../lib/mail');

const ID = /^[a-z0-9]{8,40}$/;
async function readItem(id) {
  const r = await get('requests/' + id + '.json', { access: 'private' }).catch(() => null);
  return r && r.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : null;
}
function sameOrigin(req) {
  if (!req.headers.origin) return true;
  try { return new URL(req.headers.origin).host === req.headers.host; } catch (e) { return false; }
}
function publicView(it, settings) {
  return {
    code: code(it.id), tour: it.tour, date: it.date, time: it.time || '', guests: it.guests,
    name: (it.name || '').split(' ')[0], status: it.status, paid: !!it.paid, amount: it.paid ? it.amount : null,
    notes: it.notes || '', paymentInfo: settings.paymentInfo || '',
    clientRequest: it.clientRequest && !it.clientRequest.resolvedAt ? { type: it.clientRequest.type, at: it.clientRequest.at } : null,
  };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const { settings } = await loadConfig();

  if (req.method === 'GET') {
    const r = String(req.query.r || ''), t = String(req.query.t || '');
    if (!ID.test(r) || !validToken(r, t)) return res.status(404).json({ error: 'Enlace no válido o vencido' });
    const it = await readItem(r);
    if (!it) return res.status(404).json({ error: 'Reserva no encontrada' });
    return res.status(200).json({ booking: publicView(it, settings) });
  }
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};

  // Revisar un cupón o tarjeta de regalo antes de reservar (no lo usa todavía)
  if (b.action === 'coupon') {
    if (await limited(req, 'coupon', 20, 600)) return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
    const coupons = require('../../lib/coupons');
    const { c } = await coupons.find(b.code);
    if (!c) return res.status(404).json({ error: 'Ese código no existe.' });
    const err = coupons.check(c, new Date().toISOString().slice(0, 10));
    if (err) return res.status(400).json({ error: err });
    return res.status(200).json({ ok: true, label: coupons.label(c), type: c.type });
  }

  // Buscar con código + correo (los dos deben coincidir)
  if (b.action === 'lookup') {
    if (await limited(req, 'lookup', 10, 600)) return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos o escríbenos por WhatsApp.' });
    const id = String(b.code || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const email = String(b.email || '').trim().toLowerCase();
    const it = ID.test(id) ? await readItem(id) : null;
    if (!it || !email || String(it.email || '').trim().toLowerCase() !== email) return res.status(404).json({ error: 'No encontramos una reserva con ese código y correo.' });
    return res.status(200).json({ r: id, t: tokenFor(id) });
  }

  // Pedir cambio o cancelación (con enlace válido)
  if (b.action === 'change' || b.action === 'cancel') {
    if (await limited(req, 'clientreq', 6, 600)) return res.status(429).json({ error: 'Demasiados pedidos. Escríbenos por WhatsApp.' });
    const r = String(b.r || ''), t = String(b.t || '');
    if (!ID.test(r) || !validToken(r, t)) return res.status(404).json({ error: 'Enlace no válido' });
    const it = await readItem(r);
    if (!it) return res.status(404).json({ error: 'Reserva no encontrada' });
    if (it.status === 'rechazada') return res.status(400).json({ error: 'Esta solicitud ya no está activa.' });
    const msg = String(b.message || '').trim().slice(0, 600);
    if (b.action === 'change' && !msg) return res.status(400).json({ error: 'Cuéntanos qué quieres cambiar.' });
    it.clientRequest = { type: b.action === 'cancel' ? 'cancelación' : 'cambio', message: msg, at: new Date().toISOString() };
    it.updatedAt = it.clientRequest.at;
    await put('requests/' + r + '.json', JSON.stringify(it), { access: 'private', contentType: 'application/json', allowOverwrite: true });
    try {
      await runFlow('aviso_admin', { ...it, notes: 'PEDIDO DEL CLIENTE (' + it.clientRequest.type + '): ' + (msg || '—') }, { force: true });
    } catch (e) { console.error('mail', e && e.message); }
    return res.status(200).json({ ok: true, booking: publicView(it, settings) });
  }
  res.status(400).json({ error: 'Acción no válida' });
};
