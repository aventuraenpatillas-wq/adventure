const { sign, safeEqual, sameOrigin, sessionCookie, SESSION_SECONDS } = require('../../lib/auth');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const pass = String((req.body && req.body.password) || '').slice(0, 200);
  const expected = process.env.ADMIN_PASSWORD || '';
  if (!expected || !safeEqual(pass, expected)) {
    await wait(1000); // frena los intentos de adivinar la contraseña
    return res.status(401).json({ error: 'Contraseña incorrecta' });
  }
  res.setHeader('Set-Cookie', sessionCookie(sign(), SESSION_SECONDS));
  res.status(200).json({ ok: true });
};
