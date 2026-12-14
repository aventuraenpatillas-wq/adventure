// Reservas de FareHarbor desde su calendario ICS (variable FAREHARBOR_ICS_URL en Vercel).
const { parse } = require('../ics');
let cache = { at: 0, events: null };

module.exports = async (req, res) => {
  const url = process.env.FAREHARBOR_ICS_URL || '';
  if (!/^https:\/\/(www\.)?fareharbor\.com\//.test(url)) return res.status(200).json({ configured: false, events: [] });
  try {
    if (!cache.events || Date.now() - cache.at > 5 * 60 * 1000 || req.query.refresh) {
      const r = await fetch(url, { headers: { Accept: 'text/calendar' } });
      if (!r.ok) throw new Error('FareHarbor respondió ' + r.status);
      cache = { at: Date.now(), events: parse(await r.text()) };
    }
    const from = String(req.query.from || ''), to = String(req.query.to || '');
    const ev = cache.events.filter((e) => (!from || e.date >= from) && (!to || e.date <= to));
    res.status(200).json({ configured: true, events: ev, fetchedAt: new Date(cache.at).toISOString(), total: cache.events.length });
  } catch (e) {
    res.status(502).json({ configured: true, error: 'No se pudo leer el calendario de FareHarbor: ' + String(e.message || e).slice(0, 120) });
  }
};
