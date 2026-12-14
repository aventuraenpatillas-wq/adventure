// Campañas por correo a grupos de clientes (Resend batch, 100 por llamada). Respeta las bajas.
const crypto = require('crypto');
const { isAdmin, sameOrigin } = require('../auth');
const { readJson, writeJson } = require('../store');
const { loadConfig } = require('../mail');
const { unsubUrl } = require('../unsub');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SITE = 'https://www.adventureandwatersports.com';
function html(text, unsub) {
  const esc = String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const body = esc.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#145A34">$1</a>').replace(/\n/g, '<br>');
  return '<div style="background:#F4F6F8;padding:24px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:560px;margin:auto;background:#FFFFFF;border-radius:14px;overflow:hidden">' +
    '<div style="background:#0B2530;padding:18px;text-align:center"><img src="' + SITE + '/img/logo-sm.png" alt="Adventure and Water Sports" width="180" style="width:180px;height:auto"></div>' +
    '<div style="padding:24px;color:#0F172A;font-size:15px;line-height:1.6">' + body + '</div>' +
    '<div style="padding:14px 24px;background:#F7F8FA;color:#64748B;font-size:12px">Adventure and Water Sports · Patillas, Puerto Rico · WhatsApp 787-710-4297<br>¿No quieres más promociones? <a href="' + unsub + '" style="color:#64748B">Darte de baja</a></div></div></div>';
}

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  const camps = await readJson('config/campaigns.json', []);
  const unsub = await readJson('config/unsubscribed.json', []);
  if (req.method === 'GET') return res.status(200).json({ items: camps, unsubscribed: unsub, canSend: !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM) });
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  if (!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)) return res.status(400).json({ error: 'El envío de correos no está configurado' });
  const b = req.body || {};
  const subject = String(b.subject || '').trim().slice(0, 200), body = String(b.body || '').trim().slice(0, 8000);
  if (!subject || body.length < 10) return res.status(400).json({ error: 'Escribe el asunto y el mensaje' });
  const { settings } = await loadConfig();
  let rcpts = (Array.isArray(b.recipients) ? b.recipients : []).map((r) => ({ email: String(r.email || '').trim().toLowerCase(), name: String(r.name || '').trim().slice(0, 100) }))
    .filter((r) => EMAIL.test(r.email) && !unsub.includes(r.email));
  const seen = new Set(); rcpts = rcpts.filter((r) => (seen.has(r.email) ? false : seen.add(r.email)));
  if (b.test) {
    if (!EMAIL.test(settings.adminEmail || '')) return res.status(400).json({ error: 'Pon tu correo en Correos y flujos → Ajustes para recibir la prueba' });
    rcpts = [{ email: settings.adminEmail, name: (rcpts[0] && rcpts[0].name) || 'Prueba' }];
  }
  if (!rcpts.length) return res.status(400).json({ error: 'No hay destinatarios (o todos se dieron de baja)' });
  if (rcpts.length > 1000) return res.status(400).json({ error: 'Máximo 1,000 por campaña' });
  const from = settings.fromName + ' <' + process.env.EMAIL_FROM + '>';
  let sent = 0; const errors = [];
  for (let i = 0; i < rcpts.length; i += 100) {
    const chunk = rcpts.slice(i, i + 100).map((r) => {
      const first = r.name.split(' ')[0] || '';
      const t = (s) => s.replace(/\{nombre\}/g, first).replace(/\{nombre_completo\}/g, r.name);
      const u = unsubUrl(r.email);
      return { from, to: [r.email], subject: t(subject), text: t(body) + '\n\n—\nDarte de baja: ' + u, html: html(t(body), u), reply_to: settings.adminEmail || undefined, headers: { 'List-Unsubscribe': '<' + u + '>' } };
    });
    const r = await fetch('https://api.resend.com/emails/batch', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(chunk) });
    if (r.ok) sent += chunk.length; else errors.push((await r.text()).slice(0, 200));
  }
  if (!b.test) {
    camps.unshift({ id: Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), at: new Date().toISOString(), subject, segment: String(b.segment || '').slice(0, 80), total: rcpts.length, sent, errors: errors.slice(0, 3) });
    await writeJson('config/campaigns.json', camps.slice(0, 200));
  }
  res.status(errors.length && !sent ? 502 : 200).json({ ok: !!sent, sent, total: rcpts.length, errors, test: !!b.test });
};
