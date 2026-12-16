// Firma del waiver por el cliente: /waiver.html?r=<reserva>&t=<firma del enlace>
const crypto = require('crypto');
const { get, put } = require('@vercel/blob');
const { validToken } = require('../../lib/clientlink');
const { limited } = require('../../lib/ratelimit');
const W = require('../../lib/waiver');
const { tourEn } = require('../../lib/tourname');

const ID = /^[a-z0-9]{8,40}$/;
async function readItem(id) {
  const r = await get('requests/' + id + '.json', { access: 'private' }).catch(() => null);
  return r && r.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : null;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const q = req.method === 'GET' ? req.query : req.body || {};
  const r = String(q.r || ''), t = String(q.t || '');
  if (!ID.test(r) || !validToken(r, t)) return res.status(404).json({ error: 'Enlace no válido' });
  const item = await readItem(r);
  if (!item) return res.status(404).json({ error: 'Reserva no encontrada' });
  const text = await W.loadText();
  const signed = await W.readSigned(r);

  if (req.method === 'GET') {
    return res.status(200).json({
      booking: { tour: item.tour, tourEn: await tourEn(item.tour), date: item.date, guests: item.guests, name: item.name },
      waiver: { title: text.title, body: text.body, titleEn: text.titleEn, bodyEn: text.bodyEn, version: text.version },
      signed: signed ? { at: signed.signedAt, by: signed.signer, participants: signed.participants.map((p) => p.name) } : null,
    });
  }
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers.origin) { try { if (new URL(req.headers.origin).host !== req.headers.host) return res.status(403).json({ error: 'Origen no permitido' }); } catch (e) { return res.status(403).json({ error: 'Origen no permitido' }); } }
  if (await limited(req, 'waiver', 10, 600)) return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
  const b = req.body || {};
  const s = (v, m) => String(v == null ? '' : v).trim().slice(0, m);
  const signer = s(b.signer, 120);
  const participants = (Array.isArray(b.participants) ? b.participants : []).slice(0, 60)
    .map((p) => ({ name: s(p.name, 120), minor: !!p.minor })).filter((p) => p.name);
  if (!signer) return res.status(400).json({ error: 'Escribe tu nombre completo' });
  if (!participants.length) return res.status(400).json({ error: 'Escribe el nombre de cada participante' });
  if (b.accept !== true) return res.status(400).json({ error: 'Debes aceptar los términos' });
  const sig = String(b.signature || '');
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig) || sig.length < 1500) return res.status(400).json({ error: 'Falta tu firma' });
  if (sig.length > 400000) return res.status(400).json({ error: 'La firma es muy grande; bórrala y firma otra vez' });
  const en = b.lang === 'en' && !!text.bodyEn;
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const rec = {
    requestId: r, signer, participants, email: s(b.email, 120), phone: s(b.phone, 40),
    signedAt: new Date().toISOString(), textVersion: text.version, lang: en ? 'en' : 'es',
    title: en ? text.titleEn : text.title, text: en ? text.bodyEn : text.body,
    signature: sig, ipHash: crypto.createHash('sha256').update(ip).digest('hex').slice(0, 24), userAgent: s(req.headers['user-agent'], 200),
  };
  await W.saveSigned(r, rec);
  item.waiverSignedAt = rec.signedAt; item.waiverCount = participants.length;
  await put('requests/' + r + '.json', JSON.stringify(item), { access: 'private', contentType: 'application/json', allowOverwrite: true });
  res.status(200).json({ ok: true, at: rec.signedAt });
};
