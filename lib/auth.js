const crypto = require('crypto');

const SESSION_SECONDS = 8 * 60 * 60; // 8 horas

function key() {
  return process.env.ADMIN_PASSWORD || '';
}

function hmac(payload) {
  return crypto.createHmac('sha256', key()).update('admin-session:' + payload).digest('hex');
}

// Token con vencimiento: "<expira>.<firma>". Cambiar ADMIN_PASSWORD invalida todas las sesiones.
function sign() {
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return exp + '.' + hmac(String(exp));
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Sesión de un usuario del equipo: "<expira>.<usuario>.<firma>"
function signUser(user) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return exp + '.' + user + '.' + hmac(exp + '.' + user);
}

// Devuelve { user } si la cookie es válida. El dueño (ADMIN_PASSWORD) es user "owner".
function session(req) {
  if (!key()) return null;
  const c = (req.headers && req.headers.cookie) || '';
  const m = c.match(/(?:^|;\s*)adm=([^;]+)/);
  if (!m) return null;
  const parts = m[1].split('.');
  if (!/^\d+$/.test(parts[0]) || Number(parts[0]) < Date.now() / 1000) return null;
  if (parts.length === 2) return safeEqual(parts[1], hmac(parts[0])) ? { user: 'owner' } : null;
  if (parts.length === 3 && /^[a-z0-9_-]{3,30}$/.test(parts[1])) return safeEqual(parts[2], hmac(parts[0] + '.' + parts[1])) ? { user: parts[1] } : null;
  return null;
}

function isAdmin(req) {
  return !!session(req);
}

// Rechaza peticiones que cambian datos si vienen de otro sitio (defensa extra contra CSRF).
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch (e) {
    return false;
  }
}

function sessionCookie(value, maxAge) {
  return `adm=${value}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

module.exports = { sign, signUser, session, isAdmin, sameOrigin, safeEqual, sessionCookie, SESSION_SECONDS };
