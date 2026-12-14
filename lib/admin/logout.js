const { sessionCookie } = require('../../lib/auth');

// La cookie es HttpOnly, así que solo el servidor puede borrarla.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  res.setHeader('Set-Cookie', sessionCookie('', 0));
  res.status(200).json({ ok: true });
};
