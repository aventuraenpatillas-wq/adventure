const { listHandler, str, num, date } = require('../crud');
module.exports = listHandler('config/affiliates.json', (b, prev, list) => {
  const name = str(b.name, 100); if (!name) throw new Error('Falta el nombre');
  const code = String(b.code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
  if (code.length < 2) throw new Error('El código del enlace debe tener al menos 2 letras');
  if (list.some((x) => x.code === code && (!prev || x.id !== prev.id))) throw new Error('Ese código ya lo usa otro afiliado');
  const pct = num(b.pct, 0, 100, null); if (pct === null) throw new Error('Comisión inválida');
  const payouts = (Array.isArray(b.payouts) ? b.payouts : prev ? prev.payouts || [] : []).slice(0, 500)
    .map((p) => ({ date: date(p.date), amount: num(p.amount, 0.01, 1000000, 0), note: str(p.note, 120) })).filter((p) => p.date && p.amount);
  return { name, code, pct, contact: str(b.contact, 120), phone: str(b.phone, 40), email: str(b.email, 120), active: b.active !== false, payouts };
}, { max: 500 });
