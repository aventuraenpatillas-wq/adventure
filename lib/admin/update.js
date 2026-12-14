const { get, put } = require('@vercel/blob');
const { isAdmin, sameOrigin } = require('../../lib/auth');
const { runFlow } = require('../../lib/mail');
const invoices = require('../../lib/invoices');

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
  const prevStatus = item.status;
  item.status = status;
  if (req.body.amount !== undefined) {
    const amt = Number(req.body.amount);
    if (Number.isFinite(amt) && amt >= 0 && amt <= 100000) item.amount = Math.round(amt * 100) / 100;
  }
  if (req.body.paid !== undefined) item.paid = !!req.body.paid;
  const becamePaid = req.body.paid === true && !item.paidAt;
  if (req.body.paid === true && !item.paidAt) item.paidAt = new Date().toISOString();
  if (req.body.paid === false) item.paidAt = null;
  if (req.body.resolveClientRequest && item.clientRequest) item.clientRequest.resolvedAt = new Date().toISOString();
  if (req.body.adminNote !== undefined) item.adminNote = String(req.body.adminNote).trim().slice(0, 1000);
  if (req.body.date !== undefined) {
    const d = String(req.body.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d))) return res.status(400).json({ error: 'Fecha inválida' });
    item.date = d;
  }
  if (req.body.time !== undefined) item.time = String(req.body.time).trim().slice(0, 40);
  if (req.body.guests !== undefined) {
    const g = parseInt(req.body.guests, 10);
    if (!(g >= 1 && g <= 500)) return res.status(400).json({ error: 'Personas inválidas' });
    item.guests = g;
  }
  item.updatedAt = new Date().toISOString();
  // Factura automática al cobrar (si está activada en Facturas → Ajustes)
  if (becamePaid && !item.invoiceId && item.amount > 0) {
    try {
      const st = await invoices.loadSettings();
      if (st.autoCreate) { const x = await invoices.fromRequest(item, { auto: true, method: req.body.method || '' }); item.invoiceId = x.id; }
    } catch (e) { console.error('invoice', e && e.message); }
  }
  await put(pathname, JSON.stringify(item), {
    access: 'private',
    contentType: 'application/json',
    allowOverwrite: true,
  });
  if (prevStatus !== status && (status === 'aprobada' || status === 'rechazada')) {
    try { await runFlow(status, item); } catch (e) { console.error('mail', status, e && e.message); }
  }
  res.status(200).json({ ok: true, item });
};
