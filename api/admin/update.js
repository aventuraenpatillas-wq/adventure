const { get, put } = require('@vercel/blob');
const { isAdmin, sameOrigin } = require('../../lib/auth');

const STATUSES = ['pendiente', 'aprobada', 'rechazada'];

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const { id, status } = req.body || {};
  if (!/^[a-z0-9]+$/.test(String(id || '')) || !STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Datos inválidos' });
  }
  const pathname = `requests/${id}.json`;
  const current = await get(pathname, { access: 'private' });
  if (!current || current.statusCode !== 200) return res.status(404).json({ error: 'No encontrada' });
  const item = JSON.parse(await new Response(current.stream).text());
  item.status = status;
  if (req.body.amount !== undefined) {
    const amt = Number(req.body.amount);
    if (Number.isFinite(amt) && amt >= 0 && amt <= 100000) item.amount = Math.round(amt * 100) / 100;
  }
  if (req.body.paid !== undefined) item.paid = !!req.body.paid;
  if (req.body.paid === true && !item.paidAt) item.paidAt = new Date().toISOString();
  if (req.body.paid === false) item.paidAt = null;
  item.updatedAt = new Date().toISOString();
  await put(pathname, JSON.stringify(item), {
    access: 'private',
    contentType: 'application/json',
    allowOverwrite: true,
  });
  res.status(200).json({ ok: true, item });
};
