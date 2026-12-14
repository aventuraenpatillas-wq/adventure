const { readJson, writeJson } = require('../../lib/store');
const { isAdmin, sameOrigin } = require('../../lib/auth');

const STATUSES = ['nuevo', 'contactado', 'cliente', 'inactivo'];
const KEY_RE = /^[^\s@]{1,64}@[^\s@]{1,100}$/;

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  const crm = await readJson('config/crm.json', {});
  if (req.method === 'GET') return res.status(200).json({ crm });
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });

  const body = req.body || {};
  const key = String(body.key || '').trim().toLowerCase();
  if (!KEY_RE.test(key) || key.length > 160) return res.status(400).json({ error: 'Cliente inválido' });

  const cur = crm[key] || { status: 'nuevo', notes: [] };
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) return res.status(400).json({ error: 'Estado inválido' });
    cur.status = body.status;
  }
  if (body.note !== undefined && String(body.note).trim()) {
    const text = String(body.note).trim().slice(0, 500);
    cur.notes = [{ at: new Date().toISOString(), text }, ...(cur.notes || [])].slice(0, 100);
  }
  crm[key] = cur;
  await writeJson('config/crm.json', crm);
  res.status(200).json({ ok: true, client: cur });
};
