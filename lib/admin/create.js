const crypto = require('crypto');
const { put } = require('@vercel/blob');
const { isAdmin, sameOrigin } = require('../../lib/auth');
const { runFlow } = require('../../lib/mail');

const SOURCES = ['telefono', 'whatsapp', 'walk-in', 'correo', 'otro'];
const STATUSES = ['pendiente', 'aprobada'];

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};
  const clean = (v, max) => String(v || '').trim().slice(0, max);
  const r = {
    tour: clean(b.tour, 120),
    date: clean(b.date, 10),
    time: clean(b.time, 40),
    guests: parseInt(b.guests, 10) || 0,
    name: clean(b.name, 100),
    phone: clean(b.phone, 40),
    email: clean(b.email, 120).toLowerCase(),
    notes: clean(b.notes, 600),
  };
  if (!r.tour || !r.date || !r.name || !r.phone || r.guests < 1 || r.guests > 500) return res.status(400).json({ error: 'Faltan datos' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || isNaN(Date.parse(r.date))) return res.status(400).json({ error: 'Fecha inválida' });
  if (r.email && !/^\S+@\S+\.\S+$/.test(r.email)) return res.status(400).json({ error: 'Correo inválido' });
  const source = SOURCES.includes(b.source) ? b.source : 'otro';
  const status = STATUSES.includes(b.status) ? b.status : 'aprobada';
  const now = new Date().toISOString();
  const id = Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
  const item = { id, createdAt: now, updatedAt: now, status, source, ...r };
  const amt = Number(b.amount);
  if (b.amount !== undefined && b.amount !== '' && Number.isFinite(amt) && amt >= 0 && amt <= 100000) item.amount = Math.round(amt * 100) / 100;
  if (b.paid && item.amount != null) { item.paid = true; item.paidAt = now; }
  await put(`requests/${id}.json`, JSON.stringify(item), { access: 'private', contentType: 'application/json' });
  if (status === 'aprobada' && item.email && b.notify) {
    try { await runFlow('aprobada', item); } catch (e) { console.error('mail', e && e.message); }
  }
  res.status(200).json({ ok: true, item });
};
