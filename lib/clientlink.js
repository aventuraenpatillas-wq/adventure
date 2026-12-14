// Enlace privado del cliente: /mi-reserva.html?r=<id>&t=<firma>. La firma no se puede adivinar.
const crypto = require('crypto');
const SITE = 'https://www.adventureandwatersports.com';

// Secreto propio: nunca la contraseña del panel (con un enlace de cliente se podría intentar adivinarla sin conexión).
function secret() { return process.env.CLIENT_LINK_SECRET || ''; }
function tokenFor(id) {
  if (!secret()) return '';
  return crypto.createHmac('sha256', secret()).update('client-booking:' + id).digest('base64url').slice(0, 22);
}
function validToken(id, t) {
  const good = tokenFor(id);
  if (!good || typeof t !== 'string' || t.length !== good.length) return false;
  return crypto.timingSafeEqual(Buffer.from(good), Buffer.from(t));
}
function clientUrl(id) { const t = tokenFor(id); return t ? SITE + '/mi-reserva.html?r=' + id + '&t=' + t : SITE + '/mi-reserva.html'; }
function code(id) { return String(id || '').toUpperCase(); }

module.exports = { tokenFor, validToken, clientUrl, code };
