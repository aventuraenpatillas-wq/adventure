// Listas sencillas guardadas como un JSON (guías, gastos, cupones, afiliados…).
const crypto = require('crypto');
const { readJson, writeJson } = require('./store');
const { isAdmin, sameOrigin } = require('./auth');

function listHandler(path, sanitize, opts) {
  opts = opts || {};
  return async (req, res) => {
    if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
    let list = await readJson(path, []);
    if (req.method === 'GET') return res.status(200).json({ items: list });
    if (req.method !== 'POST') return res.status(405).end();
    if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
    const b = req.body || {};
    try {
      if (b.action === 'delete') {
        const n = list.length;
        list = list.filter((x) => x.id !== b.id);
        if (list.length === n) throw new Error('No encontrado');
      } else {
        const prev = list.find((x) => x.id === (b.item && b.item.id)) || null;
        const item = sanitize(b.item || {}, prev, list);
        item.id = prev ? prev.id : Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
        item.updatedAt = new Date().toISOString();
        if (!prev) item.createdAt = item.updatedAt;
        if (prev) list = list.map((x) => (x.id === prev.id ? item : x)); else list.push(item);
        if (list.length > (opts.max || 2000)) throw new Error('Demasiados registros');
      }
      await writeJson(path, list);
      res.status(200).json({ ok: true, items: list });
    } catch (e) {
      res.status(400).json({ error: String(e.message || e) });
    }
  };
}

const str = (v, m) => String(v == null ? '' : v).trim().slice(0, m);
const num = (v, min, max, dflt) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : dflt; };
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');

module.exports = { listHandler, str, num, date };
