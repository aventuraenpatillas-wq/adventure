// Un solo punto de entrada para todo el panel (el plan Hobby de Vercel permite 12 funciones).
const handlers = {
  ai: require('../../lib/admin/ai'),
  affiliates: require('../../lib/admin/affiliates'),
  coupons: require('../../lib/admin/coupons'),
  expenses: require('../../lib/admin/expenses'),
  campaigns: require('../../lib/admin/campaigns'),
  cancelday: require('../../lib/admin/cancelday'),
  staff: require('../../lib/admin/staff'),
  waivers: require('../../lib/admin/waivers'),
  weather: require('../../lib/admin/weather'),
  automations: require('../../lib/admin/automations'),
  create: require('../../lib/admin/create'),
  crm: require('../../lib/admin/crm'),
  health: require('../../lib/admin/health'),
  inventory: require('../../lib/admin/inventory'),
  invoices: require('../../lib/admin/invoices'),
  login: require('../../lib/admin/login'),
  logout: require('../../lib/admin/logout'),
  outbox: require('../../lib/admin/outbox'),
  requests: require('../../lib/admin/requests'),
  tours: require('../../lib/admin/tours'),
  update: require('../../lib/admin/update'),
};

module.exports = async (req, res) => {
  const name = String((req.query && req.query.action) || '');
  const h = Object.prototype.hasOwnProperty.call(handlers, name) ? handlers[name] : null;
  if (!h) return res.status(404).json({ error: 'No existe' });
  return h(req, res);
};
