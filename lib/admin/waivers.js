const { isAdmin, sameOrigin } = require('../auth');
const W = require('../waiver');
const { clientUrl } = require('../clientlink');

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  if (req.method === 'GET') {
    if (req.query.id) {
      const id = String(req.query.id);
      if (!/^[a-z0-9]{8,40}$/.test(id)) return res.status(400).json({ error: 'Reserva inválida' });
      return res.status(200).json({ signed: await W.readSigned(id), link: clientUrl(id).replace('/mi-reserva.html', '/waiver.html') });
    }
    return res.status(200).json({ text: await W.loadText(), defaults: W.DEFAULT });
  }
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};
  const cur = await W.loadText();
  const title = String(b.title || '').trim().slice(0, 200), body = String(b.body || '').trim().slice(0, 12000);
  if (!title || body.length < 50) return res.status(400).json({ error: 'El texto es muy corto' });
  const titleEn = String(b.titleEn || '').trim().slice(0, 200), bodyEn = String(b.bodyEn || '').trim().slice(0, 12000);
  const changed = title !== cur.title || body !== cur.body || titleEn !== (cur.titleEn || '') || bodyEn !== (cur.bodyEn || '');
  const next = { title, body, titleEn, bodyEn, version: changed ? (cur.version || 1) + 1 : cur.version || 1, updatedAt: new Date().toISOString() };
  await W.saveText(next);
  res.status(200).json({ ok: true, text: next });
};
