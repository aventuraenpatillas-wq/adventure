// Cancela todas las reservas activas de un día (por ejemplo, por clima) y avisa a cada cliente.
const { list, get, put } = require('@vercel/blob');
const { isAdmin, sameOrigin } = require('../auth');
const { runFlow } = require('../mail');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};
  const date = String(b.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Fecha inválida' });
  const tour = b.tour ? String(b.tour).slice(0, 120) : '';
  const reason = String(b.reason || 'mal tiempo').trim().slice(0, 300);
  const done = [];
  let cursor;
  do {
    const page = await list({ prefix: 'requests/', cursor, limit: 1000 });
    for (const bl of page.blobs) {
      const r = await get(bl.pathname, { access: 'private' }).catch(() => null);
      if (!r || r.statusCode !== 200) continue;
      const it = JSON.parse(await new Response(r.stream).text());
      if (it.date !== date || !['aprobada', 'pendiente'].includes(it.status) || (tour && it.tour !== tour)) continue;
      it.status = 'cancelada'; it.cancelReason = reason; it.updatedAt = new Date().toISOString();
      await put(bl.pathname, JSON.stringify(it), { access: 'private', contentType: 'application/json', allowOverwrite: true });
      let mail = null;
      if (b.notify !== false && it.email) {
        try { const m = await runFlow('cancelada', it, { vars: { motivo: reason } }); mail = m && m.status; } catch (e) { mail = 'error'; }
      }
      done.push({ id: it.id, name: it.name, phone: it.phone, tour: it.tour, mail });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  res.status(200).json({ ok: true, cancelled: done });
};
