const { isAdmin, sameOrigin } = require('../../lib/auth');
const { loadConfig, saveConfig, DEFAULT_FLOWS, canSend } = require('../../lib/mail');
const { aiReady } = require('../../lib/ai');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  const cfg = await loadConfig();
  if (req.method === 'GET') return res.status(200).json({ ...cfg, canSend: canSend(), aiReady: aiReady() });
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};
  const out = { flows: {}, settings: { ...cfg.settings } };
  Object.keys(DEFAULT_FLOWS).forEach((k) => {
    const cur = cfg.flows[k], inc = (b.flows || {})[k] || {};
    out.flows[k] = {
      enabled: inc.enabled !== undefined ? !!inc.enabled : cur.enabled,
      mode: ['auto', 'draft'].includes(inc.mode) ? inc.mode : cur.mode,
      subject: inc.subject !== undefined ? String(inc.subject).slice(0, 200) : cur.subject,
      body: inc.body !== undefined ? String(inc.body).slice(0, 5000) : cur.body,
    };
  });
  const s = b.settings || {};
  if (s.adminEmail !== undefined) {
    const v = String(s.adminEmail).trim();
    if (v && !EMAIL.test(v)) return res.status(400).json({ error: 'Correo inválido' });
    out.settings.adminEmail = v;
  }
  if (s.fromName !== undefined) out.settings.fromName = String(s.fromName).trim().slice(0, 80) || cfg.settings.fromName;
  if (s.paymentInfo !== undefined) out.settings.paymentInfo = String(s.paymentInfo).trim().slice(0, 400);
  for (const k of ['reviewGoogle', 'reviewTripadvisor']) {
    if (s[k] === undefined) continue;
    const v = String(s[k]).trim();
    if (v && !/^https:\/\//.test(v)) return res.status(400).json({ error: 'Los enlaces de reseñas deben empezar con https://' });
    out.settings[k] = v.slice(0, 400);
  }
  await saveConfig(out);
  const fresh = await loadConfig();
  res.status(200).json({ ok: true, ...fresh, canSend: canSend(), aiReady: aiReady() });
};
