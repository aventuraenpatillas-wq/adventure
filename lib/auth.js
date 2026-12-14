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

function isAdmin(req) {
  if (!key()) return false;
  const c = req.headers.cookie || '';
  const m = c.match(/(?:^|;\s*)adm=([^;]+)/);
  if (!m) return false;
  const parts = m[1].split('.');
  if (parts.length !== 2 || !/^\d+$/.test(parts[0])) return false;
  const exp = Number(parts[0]);
  if (exp < Date.now() / 1000) return false;
  return safeEqual(parts[1], hmac(parts[0]));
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

module.exports = { sign, isAdmin, sameOrigin, safeEqual, sessionCookie, SESSION_SECONDS };
