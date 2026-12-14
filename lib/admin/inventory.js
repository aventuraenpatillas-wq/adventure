const crypto = require('crypto');
const { readJson, writeJson } = require('../../lib/store');
const { isAdmin, sameOrigin } = require('../../lib/auth');

const CATS = ['Kayak', 'Paddleboard', 'Jet ski', 'Bote', 'Chalecos', 'Snorkel', 'Vehículo', 'Otro'];
const int = (v, max) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 && n <= max ? n : null; };

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  const inv = await readJson('config/inventory.json', []);
  if (req.method === 'GET') return res.status(200).json({ items: inv, categories: CATS });
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};

  if (b.action === 'delete') {
    const next = inv.filter((x) => x.id !== b.id);
    if (next.length === inv.length) return res.status(404).json({ error: 'No encontrado' });
    await writeJson('config/inventory.json', next);
    return res.status(200).json({ ok: true, items: next });
  }

  const name = String(b.name || '').trim().slice(0, 80);
  const total = int(b.total, 10000), maint = int(b.maintenance || 0, 10000), min = int(b.minimum || 0, 10000);
  if (!name || total === null || maint === null || min === null) return res.status(400).json({ error: 'Revisa nombre y cantidades' });
  if (maint > total) return res.status(400).json({ error: 'En mantenimiento no puede ser mayor que el total' });
  const lastService = String(b.lastService || '');
  if (lastService && !/^\d{4}-\d{2}-\d{2}$/.test(lastService)) return res.status(400).json({ error: 'Fecha inválida' });
  const item = {
    id: /^[a-z0-9]{6,40}$/.test(String(b.id || '')) ? b.id : Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
    name, category: CATS.includes(b.category) ? b.category : 'Otro',
    total, maintenance: maint, minimum: min, lastService,
    notes: String(b.notes || '').trim().slice(0, 300),
    updatedAt: new Date().toISOString(),
  };
  const i = inv.findIndex((x) => x.id === item.id);
  if (i >= 0) inv[i] = item; else inv.push(item);
  if (inv.length > 500) return res.status(400).json({ error: 'Demasiados artículos' });
  await writeJson('config/inventory.json', inv);
  res.status(200).json({ ok: true, items: inv });
};
