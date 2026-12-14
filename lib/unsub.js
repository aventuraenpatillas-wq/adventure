const crypto = require('crypto');
const SITE = 'https://www.adventureandwatersports.com';
function secret() { return process.env.CLIENT_LINK_SECRET || ''; }
function unsubToken(email) { return secret() ? crypto.createHmac('sha256', secret()).update('unsub:' + String(email).toLowerCase()).digest('base64url').slice(0, 22) : ''; }
function validUnsub(email, t) { const g = unsubToken(email); return !!g && t.length === g.length && crypto.timingSafeEqual(Buffer.from(g), Buffer.from(t)); }
function unsubUrl(email) { return SITE + '/api/public/booking?unsub=' + encodeURIComponent(String(email).toLowerCase()) + '&t=' + unsubToken(email); }
module.exports = { unsubToken, validUnsub, unsubUrl };
