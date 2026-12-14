const crypto = require('crypto');
const { sign } = require('../../lib/auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const pass = (req.body && req.body.password) || '';
  const expected = process.env.ADMIN_PASSWORD || '';
  const a = Buffer.from(pass), e = Buffer.from(expected);
  const same = expected && a.length === e.length && crypto.timingSafeEqual(a, e);
  if (!same) return res.status(401).json({ error: 'Contraseña incorrecta' });
  res.setHeader('Set-Cookie', `adm=${sign()}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`);
  res.status(200).json({ ok: true });
};
