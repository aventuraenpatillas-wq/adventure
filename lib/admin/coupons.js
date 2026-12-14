const crypto = require('crypto');
const { readJson, writeJson } = require('../store');
const { isAdmin, sameOrigin } = require('../auth');
const { PATH, normCode } = require('../coupons');
const { str, num, date } = require('../crud');

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  let list = await readJson(PATH, []);
  if (req.method === 'GET') return res.status(200).json({ items: list });
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};
  try {
    if (b.action === 'delete') {
      list = list.filter((x) => x.id !== b.id);
    } else if (b.action === 'redeem') {
      const c = list.find((x) => x.id === b.id && x.type === 'gift');
      if (!c) throw new Error('Tarjeta no encontrada');
      const amt = num(b.amount, 0.01, 100000, null);
      if (amt === null) throw new Error('Monto inválido');
      if (amt > c.balance) throw new Error('El monto es mayor que el balance ($' + c.balance.toFixed(2) + ')');
      c.balance = Math.round((c.balance - amt) * 100) / 100;
      c.history = [{ at: new Date().toISOString(), amount: -amt, note: str(b.note, 120) }, ...(c.history || [])].slice(0, 100);
    } else {
      const it = b.item || {};
      const prev = list.find((x) => x.id === it.id) || null;
      const type = ['percent', 'fixed', 'gift'].includes(it.type) ? it.type : 'percent';
      let code = normCode(it.code);
      if (!code && type === 'gift') code = 'REGALO-' + crypto.randomBytes(3).toString('hex').toUpperCase();
      if (!code || code.length < 3) throw new Error('El código debe tener al menos 3 letras o números');
      if (list.some((x) => x.code === code && (!prev || x.id !== prev.id))) throw new Error('Ya existe un código ' + code);
      const value = num(it.value, 0, type === 'percent' ? 100 : 100000, null);
      if (value === null || value <= 0) throw new Error(type === 'percent' ? 'El porcentaje debe ser de 1 a 100' : 'El monto debe ser mayor que 0');
      const c = {
        id: prev ? prev.id : Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
        code, type, value, active: it.active !== false, expires: date(it.expires), note: str(it.note, 200),
        maxUses: type === 'gift' ? 0 : Math.max(0, parseInt(it.maxUses, 10) || 0), uses: prev ? prev.uses || 0 : 0,
        buyer: str(it.buyer, 120), recipient: str(it.recipient, 120), message: str(it.message, 300),
        createdAt: prev ? prev.createdAt : new Date().toISOString(), updatedAt: new Date().toISOString(),
      };
      if (type === 'gift') { c.balance = prev ? prev.balance : value; c.history = prev ? prev.history || [] : [{ at: c.createdAt, amount: value, note: 'Emitida' }]; }
      if (prev) list = list.map((x) => (x.id === prev.id ? c : x)); else list.push(c);
    }
    await writeJson(PATH, list);
    res.status(200).json({ ok: true, items: list });
  } catch (e) { res.status(400).json({ error: String(e.message || e) }); }
};
