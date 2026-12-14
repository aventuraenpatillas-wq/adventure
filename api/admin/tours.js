const catalog = require('../../data/tours-catalog.json');
const { readJson, writeJson } = require('../../lib/store');
const { isAdmin, sameOrigin } = require('../../lib/auth');

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  const overrides = await readJson('config/tours.json', {});
  if (req.method === 'GET') {
    return res.status(200).json({
      tours: catalog.map((t) => ({ ...t, ...(overrides[t.pk] || {}) })),
    });
  }
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const { pk, price, name, hidden } = req.body || {};
  if (!catalog.find((t) => t.pk === String(pk))) return res.status(400).json({ error: 'Tour no existe' });
  const cur = overrides[pk] || {};
  if (price !== undefined && price !== '') {
    const n = Number(price);
    if (!Number.isFinite(n) || n < 0 || n > 5000) return res.status(400).json({ error: 'Precio inválido' });
    cur.price = Math.round(n);
  }
  if (name !== undefined) cur.name = String(name).trim().slice(0, 120);
  if (hidden !== undefined) cur.hidden = !!hidden;
  overrides[pk] = cur;
  await writeJson('config/tours.json', overrides);
  res.status(200).json({ ok: true });
};
