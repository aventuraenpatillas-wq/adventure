const { get, put } = require('@vercel/blob');
const { isAdmin, sameOrigin } = require('../../lib/auth');
const { runFlow } = require('../../lib/mail');
const invoices = require('../../lib/invoices');

const STATUSES = ['pendiente', 'aprobada', 'rechazada', 'cancelada'];
const SID = /^[a-z0-9-]{0,40}$/;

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
  const B = req.body;
  if (B.guide !== undefined) { if (!SID.test(String(B.guide))) return res.status(400).json({ error: 'Guía inválido' }); item.guide = String(B.guide); }
  if (B.affiliate !== undefined) { if (!SID.test(String(B.affiliate))) return res.status(400).json({ error: 'Afiliado inválido' }); item.affiliate = String(B.affiliate); }
  if (B.checkedIn !== undefined) { item.checkedIn = !!B.checkedIn; item.checkedInAt = B.checkedIn ? new Date().toISOString() : null; }
  if (B.total !== undefined) {
    if (B.total === '' || B.total === null) delete item.total;
    else { const t = Number(B.total); if (!(t >= 0 && t <= 100000)) return res.status(400).json({ error: 'Total inválido' }); item.total = Math.round(t * 100) / 100; }
  }
  if (B.cancelReason !== undefined) item.cancelReason = String(B.cancelReason).trim().slice(0, 300);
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
  if (prevStatus !== status && status === 'cancelada' && B.notify !== false) {
    try { await runFlow('cancelada', item, { vars: { motivo: item.cancelReason || 'un cambio de último momento' } }); } catch (e) { console.error('mail', e && e.message); }
  }
  if (prevStatus !== status && (status === 'aprobada' || status === 'rechazada')) {
    try { await runFlow(status, item); } catch (e) { console.error('mail', status, e && e.message); }
  }
  res.status(200).json({ ok: true, item });
};
