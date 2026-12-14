const crypto = require('crypto');
const { put } = require('@vercel/blob');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const b = req.body || {};
  const clean = (v, max) => String(v || '').trim().slice(0, max);
  const r = {
    tour: clean(b.tour, 120),
    date: clean(b.date, 10),
    time: clean(b.time, 40),
    guests: parseInt(b.guests, 10) || 0,
    name: clean(b.name, 100),
    phone: clean(b.phone, 40),
    email: clean(b.email, 120),
    notes: clean(b.notes, 600),
  };
  if (!r.tour || !r.date || !r.name || !r.phone || !r.email || r.guests < 1) {
    return res.status(400).json({ error: 'Faltan datos' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return res.status(400).json({ error: 'Fecha inválida' });
  if (!/^\S+@\S+\.\S+$/.test(r.email)) return res.status(400).json({ error: 'Correo inválido' });

  const id = Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
  const item = { id, createdAt: new Date().toISOString(), status: 'pendiente', ...r };
  await put(`requests/${id}.json`, JSON.stringify(item), {
    access: 'private',
    contentType: 'application/json',
  });
  res.status(200).json({ ok: true, id });
};
