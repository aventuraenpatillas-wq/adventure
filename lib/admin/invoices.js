const { get, put } = require('@vercel/blob');
const { isAdmin, sameOrigin } = require('../../lib/auth');
const inv = require('../../lib/invoices');
const { runFlow } = require('../../lib/mail');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const money = (n) => '$' + Number(n || 0).toFixed(2);

async function sendInvoice(x, to) {
  const msg = await runFlow('factura', { id: x.requestId || '', name: x.client.name, email: to || x.client.email }, {
    force: true, sendNow: true, to: to || x.client.email,
    vars: { numero_factura: x.number, total_factura: money(x.total), enlace_factura: inv.publicUrl(x.id) },
  });
  return msg;
}

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  if (req.method === 'GET') {
    const [items, settings] = await Promise.all([inv.all(), inv.loadSettings()]);
    items.forEach((x) => { x.link = inv.publicUrl(x.id); });
    return res.status(200).json({ items, settings, methods: inv.METHODS });
  }
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};
  try {
    if (b.action === 'settings') {
      const cur = await inv.loadSettings(), s = b.settings || {}, t = (v, m) => String(v == null ? '' : v).trim().slice(0, m);
      ['businessName', 'address', 'phone', 'taxId', 'footer'].forEach((k) => { if (s[k] !== undefined) cur[k] = t(s[k], k === 'footer' ? 400 : 200); });
      if (s.email !== undefined) { const e = t(s.email, 120); if (e && !EMAIL.test(e)) throw new Error('Correo inválido'); cur.email = e; }
      if (s.prefix !== undefined) cur.prefix = t(s.prefix, 10).replace(/[^A-Za-z0-9-]/g, '') || 'AWS-';
      if (s.ivuRate !== undefined) { const n = Number(s.ivuRate); if (!(n >= 0 && n <= 30)) throw new Error('IVU inválido'); cur.ivuRate = n; }
      if (s.autoCreate !== undefined) cur.autoCreate = !!s.autoCreate;
      await inv.saveSettings(cur);
      return res.status(200).json({ ok: true, settings: cur });
    }
    if (b.action === 'create') {
      const x = await inv.create(b.invoice || {});
      x.link = inv.publicUrl(x.id);
      return res.status(200).json({ ok: true, item: x });
    }
    if (b.action === 'fromRequest') {
      if (!/^[a-z0-9]{8,40}$/.test(String(b.requestId || ''))) throw new Error('Reserva inválida');
      const r = await get('requests/' + b.requestId + '.json', { access: 'private' }).catch(() => null);
      if (!r || r.statusCode !== 200) throw new Error('Reserva no encontrada');
      const item = JSON.parse(await new Response(r.stream).text());
      if (item.invoiceId) { const ex = await inv.read(item.invoiceId); if (ex && ex.status !== 'anulada') { ex.link = inv.publicUrl(ex.id); return res.status(200).json({ ok: true, item: ex, existed: true }); } }
      if (!(item.amount > 0)) throw new Error('Primero anota el monto cobrado en la reserva');
      const x = await inv.fromRequest(item, { status: item.paid ? 'pagada' : 'borrador' });
      item.invoiceId = x.id;
      await put('requests/' + item.id + '.json', JSON.stringify(item), { access: 'private', contentType: 'application/json', allowOverwrite: true });
      x.link = inv.publicUrl(x.id);
      return res.status(200).json({ ok: true, item: x });
    }
    const x = await inv.read(b.id);
    if (!x) return res.status(404).json({ error: 'Factura no encontrada' });
    if (b.action === 'update') {
      if (x.status === 'anulada') throw new Error('Una factura anulada no se puede editar');
      const was = x.status;
      Object.assign(x, inv.clean(b.invoice || {}, x));
      if (x.status === 'pagada' && was !== 'pagada') x.paidAt = new Date().toISOString();
      if (!x.client.name) throw new Error('Falta el nombre del cliente');
      if (!x.items.length) throw new Error('Agrega al menos una línea');
      await inv.save(x);
    } else if (b.action === 'status') {
      if (!inv.STATUSES.includes(b.status)) throw new Error('Estado inválido');
      if (x.status === 'anulada' && b.status !== 'anulada') throw new Error('Una factura anulada no se puede reabrir; crea una nueva');
      if (b.status === 'pagada' && x.status !== 'pagada') x.paidAt = new Date().toISOString();
      if (b.status === 'anulada') x.voidedAt = new Date().toISOString();
      if (b.method !== undefined && inv.METHODS.includes(String(b.method))) x.method = String(b.method);
      x.status = b.status;
      await inv.save(x);
    } else if (b.action === 'send') {
      const to = String(b.to || x.client.email || '').trim();
      if (!EMAIL.test(to)) throw new Error('Falta un correo válido para el cliente');
      const msg = await sendInvoice(x, to);
      if (!msg) throw new Error('No se pudo preparar el correo');
      if (msg.status === 'enviado') { x.sentAt = msg.sentAt; if (x.status === 'borrador') x.status = 'enviada'; await inv.save(x); }
      x.link = inv.publicUrl(x.id);
      return res.status(200).json({ ok: true, item: x, mail: { status: msg.status, error: msg.error || null, id: msg.id } });
    } else throw new Error('Acción no válida');
    x.link = inv.publicUrl(x.id);
    res.status(200).json({ ok: true, item: x });
  } catch (e) {
    res.status(400).json({ error: String(e.message || e) });
  }
};
