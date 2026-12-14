const { sign, signUser, safeEqual, sameOrigin, sessionCookie, SESSION_SECONDS } = require('../../lib/auth');
const users = require('../../lib/users');
const { limited } = require('../../lib/ratelimit');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  if (await limited(req, 'login', 10, 900)) return res.status(429).json({ error: 'Demasiados intentos. Espera 15 minutos.' });
  const pass = String((req.body && req.body.password) || '').slice(0, 200);
  const username = String((req.body && req.body.username) || '').trim().toLowerCase().slice(0, 30);
  if (!username || username === 'owner' || username === 'dueño' || username === 'dueno') {
    const expected = process.env.ADMIN_PASSWORD || '';
    if (!expected || !safeEqual(pass, expected)) { await wait(1000); return res.status(401).json({ error: 'Contraseña incorrecta' }); }
    res.setHeader('Set-Cookie', sessionCookie(sign(), SESSION_SECONDS));
    req.adminUser = { user: 'owner', role: 'owner', name: 'Dueño' };
    return res.status(200).json({ ok: true, role: 'owner' });
  }
  const list = await users.all();
  const u = list.find((x) => x.username === username);
  if (!u || !u.active || !users.verify(pass, u.hash)) { await wait(1000); return res.status(401).json({ error: 'Usuario o contraseña incorrectos' }); }
  u.lastLogin = new Date().toISOString();
  await users.save(list);
  res.setHeader('Set-Cookie', sessionCookie(signUser(u.username), SESSION_SECONDS));
  req.adminUser = { user: u.username, role: u.role, name: u.name };
  res.status(200).json({ ok: true, role: u.role });
};
