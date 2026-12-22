// Fechas para la reserva directa: primer día que se puede pedir (24 horas de anticipación)
// y días llenos de un tour según el cupo diario que se pone en el panel.
const { list, get } = require('@vercel/blob');
const { readJson } = require('./store');
const catalog = require('../data/tours-catalog.json');

function prToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Puerto_Rico', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function plusDays(k, n) {
  const x = new Date(k + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10);
}
// El cliente escoge mañana o tarde, no una hora exacta: el primer día con 24 horas seguras es pasado mañana.
function firstBookable() { return plusDays(prToday(), 2); }

// Días (YYYY-MM-DD) entre from y to en que el tour ya llenó su cupo diario. Sin cupo puesto: ninguno.
async function fullDays(tour, from, to) {
  const ov = await readJson('config/tours.json', {});
  const t = catalog.find((c) => c.name === tour || (ov[c.pk] && ov[c.pk].name === tour))
    || Object.keys(ov).filter((k) => ov[k] && ov[k].custom && ov[k].name === tour).map((k) => ({ pk: k }))[0];
  const cap = t && ov[t.pk] && ov[t.pk].capacity;
  if (!cap) return [];
  const used = {}; let cursor;
  do {
    const page = await list({ prefix: 'requests/', cursor, limit: 1000 });
    const got = await Promise.all(page.blobs.map(async (bl) => {
      const x = await get(bl.pathname, { access: 'private' }).catch(() => null);
      return x && x.statusCode === 200 ? JSON.parse(await new Response(x.stream).text()) : null;
    }));
    got.forEach((x) => {
      if (x && x.tour === tour && x.date >= from && x.date <= to && (x.status === 'aprobada' || x.status === 'pendiente')) used[x.date] = (used[x.date] || 0) + (Number(x.guests) || 0);
    });
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return Object.keys(used).filter((d) => used[d] >= cap).sort();
}

module.exports = { prToday, plusDays, firstBookable, fullDays };
