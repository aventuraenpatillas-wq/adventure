// Factura para el cliente: /factura.html?i=<id>&t=<firma>
const inv = require('../../lib/invoices');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'GET') return res.status(405).end();
  const id = String(req.query.i || ''), t = String(req.query.t || '');
  if (!inv.validToken(id, t)) return res.status(404).json({ error: 'Enlace no válido' });
  const x = await inv.read(id);
  if (!x) return res.status(404).json({ error: 'Factura no encontrada' });
  const s = await inv.loadSettings();
  res.status(200).json({
    invoice: {
      number: x.number, date: x.date, dueDate: x.dueDate, status: x.status, client: x.client, items: x.items,
      subtotal: x.subtotal, discount: x.discount, ivu: x.ivu, ivuRate: x.ivuRate, taxable: x.taxable, total: x.total,
      notes: x.notes, method: x.method, paidAt: x.paidAt || null,
    },
    business: { name: s.businessName, address: s.address, phone: s.phone, email: s.email, taxId: s.taxId, footer: s.footer },
  });
};
