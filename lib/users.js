// Usuarios del equipo para el panel. Contraseñas guardadas con scrypt (nunca en texto).
const crypto = require('crypto');
const { readJson, writeJson } = require('./store');
const PATH = 'config/users.json';
const ROLES = ['manager', 'staff'];
function hash(pw) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(String(pw), salt, 32).toString('hex'); }
function verify(pw, stored) {
  const [salt, h] = String(stored || '').split(':'); if (!salt || !h) return false;
  const a = crypto.scryptSync(String(pw), salt, 32), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
async function all() { return readJson(PATH, []); }
async function save(list) { await writeJson(PATH, list); }
const pub = (u) => ({ username: u.username, name: u.name, role: u.role, active: u.active, createdAt: u.createdAt, lastLogin: u.lastLogin || null });

// Qué puede hacer cada rol. "owner" puede todo.
const STAFF_GET = ['requests', 'weather', 'staff', 'crm', 'waivers', 'tours', 'inventory', 'me', 'fareharbor'];
const STAFF_POST = ['update', 'create', 'crm', 'inventory', 'logout'];
const OWNER_ONLY = ['users', 'activity', 'automations', 'campaigns'];
function allowed(role, action, method) {
  if (role === 'owner') return true;
  if (role === 'manager') return !OWNER_ONLY.includes(action) || (action === 'automations' && method === 'GET');
  if (role === 'staff') return method === 'GET' ? STAFF_GET.includes(action) : STAFF_POST.includes(action);
  return false;
}
module.exports = { PATH, ROLES, hash, verify, all, save, pub, allowed };
