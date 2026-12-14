// Un solo punto de entrada para todo el panel (el plan Hobby de Vercel permite 12 funciones).
// Aquí se revisa la sesión, los permisos de cada rol y se anota la actividad.
const { session } = require('../../lib/auth');
const users = require('../../lib/users');
const activity = require('../../lib/activity');

const handlers = {
  activity: require('../../lib/admin/activity'),
  affiliates: require('../../lib/admin/affiliates'),
  ai: require('../../lib/admin/ai'),
  automations: require('../../lib/admin/automations'),
  campaigns: require('../../lib/admin/campaigns'),
  cancelday: require('../../lib/admin/cancelday'),
  connections: require('../../lib/admin/connections'),
  coupons: require('../../lib/admin/coupons'),
  create: require('../../lib/admin/create'),
  crm: require('../../lib/admin/crm'),
  expenses: require('../../lib/admin/expenses'),
  fareharbor: require('../../lib/admin/fareharbor'),
  health: require('../../lib/admin/health'),
  inventory: require('../../lib/admin/inventory'),
  invoices: require('../../lib/admin/invoices'),
  login: require('../../lib/admin/login'),
  logout: require('../../lib/admin/logout'),
  me: require('../../lib/admin/me'),
  outbox: require('../../lib/admin/outbox'),
  requests: require('../../lib/admin/requests'),
  staff: require('../../lib/admin/staff'),
  tours: require('../../lib/admin/tours'),
  update: require('../../lib/admin/update'),
  users: require('../../lib/admin/users'),
  waivers: require('../../lib/admin/waivers'),
  weather: require('../../lib/admin/weather'),
};
const PUBLIC = ['login', 'logout'];

function summary(name, b) {
  b = b || {};
  const id = b.id || (b.item && b.item.id) || b.requestId || b.pk || b.username || b.key || '';
  const bits = [b.action, b.status, b.date, b.paid === true ? 'pagada' : '', b.guide !== undefined ? 'guía' : '', b.checkedIn !== undefined ? (b.checkedIn ? 'llegó' : 'no llegó') : ''].filter(Boolean);
  if (b.item && b.item.name) bits.push(b.item.name);
  if (b.item && b.item.code) bits.push(b.item.code);
  return { id: String(id).slice(0, 80), detail: bits.join(' · ').slice(0, 200) };
}

module.exports = async (req, res) => {
  const name = String((req.query && req.query.action) || '');
  const h = Object.prototype.hasOwnProperty.call(handlers, name) ? handlers[name] : null;
  if (!h) return res.status(404).json({ error: 'No existe' });

  if (!PUBLIC.includes(name)) {
    const s = session(req);
    if (!s) return res.status(401).json({ error: 'No autorizado' });
    if (s.user === 'owner') req.adminUser = { user: 'owner', role: 'owner', name: 'Dueño' };
    else {
      const u = (await users.all()).find((x) => x.username === s.user);
      if (!u || !u.active) return res.status(401).json({ error: 'Tu usuario no está activo' });
      req.adminUser = { user: u.username, role: u.role, name: u.name };
    }
    if (!users.allowed(req.adminUser.role, name, req.method)) return res.status(403).json({ error: 'Tu usuario no tiene permiso para esto' });
  }

  let code = 200;
  const st = res.status.bind(res);
  res.status = (c) => { code = c; return st(c); };
  await h(req, res);
  if (req.method === 'POST' && code < 300 && name !== 'logout') {
    const who = req.adminUser || { user: '?', name: '?' };
    await activity.log({ user: who.user, name: who.name, action: name, ...summary(name, req.body) });
  }
};
