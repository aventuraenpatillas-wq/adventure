const { sameOrigin } = require('../auth');
const U = require('../users');

module.exports = async (req, res) => {
  const list = await U.all();
  if (req.method === 'GET') return res.status(200).json({ items: list.map(U.pub), roles: U.ROLES });
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};
  const username = String(b.username || '').trim().toLowerCase();
  try {
    if (b.action === 'delete') {
      const next = list.filter((u) => u.username !== username);
      if (next.length === list.length) throw new Error('No encontrado');
      await U.save(next);
      return res.status(200).json({ ok: true, items: next.map(U.pub) });
    }
    if (!/^[a-z0-9_-]{3,30}$/.test(username) || username === 'owner') throw new Error('Usuario: 3 a 30 letras minúsculas, números, - o _');
    const name = String(b.name || '').trim().slice(0, 80); if (!name) throw new Error('Falta el nombre');
    if (!U.ROLES.includes(b.role)) throw new Error('Rol inválido');
    let u = list.find((x) => x.username === username);
    const pw = String(b.password || '');
    if (!u) {
      if (pw.length < 10) throw new Error('La contraseña debe tener al menos 10 caracteres');
      u = { username, createdAt: new Date().toISOString() }; list.push(u);
    }
    if (pw) { if (pw.length < 10) throw new Error('La contraseña debe tener al menos 10 caracteres'); u.hash = U.hash(pw); }
    u.name = name; u.role = b.role; u.active = b.active !== false; u.updatedAt = new Date().toISOString();
    await U.save(list);
    res.status(200).json({ ok: true, items: list.map(U.pub) });
  } catch (e) { res.status(400).json({ error: String(e.message || e) }); }
};
