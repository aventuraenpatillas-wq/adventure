// Calendario privado para suscribirse (Google Calendar, iPhone): reservas aprobadas y pendientes.
const crypto = require('crypto');
const { list, get } = require('@vercel/blob');
const { feedToken } = require('../../lib/feed');

const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
module.exports = async (req, res) => {
  const good = feedToken(), t = String((req.query && req.query.t) || '');
  if (!good || t.length !== good.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(t))) return res.status(404).end();
  const from = new Date(Date.now() - 31 * 86400000).toISOString().slice(0, 10);
  const items = []; let cursor;
  do {
    const page = await list({ prefix: 'requests/', cursor, limit: 1000 });
    const got = await Promise.all(page.blobs.map(async (b) => { const r = await get(b.pathname, { access: 'private' }).catch(() => null); return r && r.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : null; }));
    got.forEach((x) => { if (x && x.date >= from && (x.status === 'aprobada' || x.status === 'pendiente')) items.push(x); });
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Adventure and Water Sports//Reservas//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Reservas Adventure', 'X-WR-TIMEZONE:America/Puerto_Rico', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H'];
  items.forEach((it) => {
    const d = it.date.replace(/-/g, ''), n = new Date(it.date + 'T12:00:00Z'); n.setUTCDate(n.getUTCDate() + 1);
    lines.push('BEGIN:VEVENT', 'UID:' + it.id + '@adventureandwatersports.com', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + n.toISOString().slice(0, 10).replace(/-/g, ''),
      'SUMMARY:' + esc((it.status === 'pendiente' ? '⏳ ' : '') + it.tour + ' · ' + it.name + ' (' + it.guests + ')'),
      'DESCRIPTION:' + esc('Hora: ' + (it.time || 'por confirmar') + '\nPersonas: ' + it.guests + '\nTeléfono: ' + it.phone + '\nEstado: ' + it.status + (it.paid ? ' · pagada' : '') + (it.notes ? '\nNotas: ' + it.notes : '')),
      'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Cache-Control', 'private, max-age=600');
  res.status(200).send(lines.join('\r\n'));
};
