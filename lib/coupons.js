// Cupones de descuento y tarjetas de regalo (mismo archivo: config/coupons.json).
const { readJson, writeJson } = require('./store');
const PATH = 'config/coupons.json';
const normCode = (c) => String(c || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);

function check(c, today) {
  if (!c || !c.active) return 'Este código no está activo.';
  if (c.expires && c.expires < today) return 'Este código ya venció.';
  if (c.type !== 'gift' && c.maxUses && (c.uses || 0) >= c.maxUses) return 'Este código ya se usó el máximo de veces.';
  if (c.type === 'gift' && !(c.balance > 0)) return 'Esta tarjeta de regalo no tiene balance.';
  return '';
}
function label(c) {
  if (c.type === 'percent') return c.value + '% de descuento';
  if (c.type === 'fixed') return '$' + c.value + ' de descuento';
  return 'Tarjeta de regalo · balance $' + Number(c.balance || 0).toFixed(2);
}
async function find(code) {
  const list = await readJson(PATH, []);
  const k = normCode(code);
  return { list, c: k ? list.find((x) => x.code === k) : null };
}
// Valida y cuenta un uso (cupones). Las tarjetas de regalo se descuentan al cobrar, desde el panel.
async function useCode(code, today) {
  const { list, c } = await find(code);
  if (!c) return { error: 'Ese código no existe.' };
  const err = check(c, today);
  if (err) return { error: err };
  if (c.type !== 'gift') { c.uses = (c.uses || 0) + 1; await writeJson(PATH, list); }
  return { coupon: { id: c.id, code: c.code, type: c.type, value: c.value, label: label(c) } };
}
module.exports = { PATH, normCode, check, label, find, useCode };
