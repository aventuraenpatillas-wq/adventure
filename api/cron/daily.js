// Tarea diaria (Vercel Cron): recordatorio el día antes, mensaje el día del tour y gracias el día después.
const { list, get, put } = require('@vercel/blob');
const { runFlow } = require('../../lib/mail');
const { safeEqual } = require('../../lib/auth');

// Fecha en Puerto Rico (UTC-4, sin horario de verano)
function prDate(offsetDays) {
  return new Date(Date.now() - 4 * 3600 * 1000 + offsetDays * 86400000).toISOString().slice(0, 10);
}

module.exports = async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  // Sin CRON_SECRET no se ejecuta: el User-Agent lo puede escribir cualquiera.
  const ok = !!secret && safeEqual(auth, 'Bearer ' + secret);
  if (!ok) return res.status(401).json({ error: 'No autorizado' });

  const plan = { [prDate(1)]: 'recordatorio', [prDate(0)]: 'dia_del_tour', [prDate(-1)]: 'gracias', [prDate(2)]: 'saldo' };
  const done = [];
  let cursor;
  do {
    const page = await list({ prefix: 'requests/', cursor, limit: 1000 });
    for (const b of page.blobs) {
      const r = await get(b.pathname, { access: 'private' }).catch(() => null);
      if (!r || r.statusCode !== 200) continue;
      const item = JSON.parse(await new Response(r.stream).text());
      const flow = plan[item.date];
      if (!flow || item.status !== 'aprobada' || !item.email) continue;
      const saldo = item.total ? Math.round((item.total - (item.amount || 0)) * 100) / 100 : 0;
      if (flow === 'saldo' && !(saldo > 0)) continue;
      item.sent = item.sent || {};
      if (item.sent[flow]) continue; // nunca dos veces el mismo correo
      try {
        const msg = await runFlow(flow, item, flow === 'saldo' ? { vars: { saldo: '$' + saldo.toFixed(2) } } : undefined);
        if (msg) {
          item.sent[flow] = msg.createdAt;
          await put(b.pathname, JSON.stringify(item), { access: 'private', contentType: 'application/json', allowOverwrite: true });
          done.push({ id: item.id, flow, status: msg.status });
        }
      } catch (e) {
        done.push({ id: item.id, flow, error: String(e.message || e).slice(0, 120) });
      }
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  res.status(200).json({ ok: true, ranAt: new Date().toISOString(), done });
};
