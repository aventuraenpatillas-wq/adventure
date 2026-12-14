const { get } = require('@vercel/blob');
const { isAdmin, sameOrigin } = require('../../lib/auth');
const { listOutbox, saveOutbox, sendNow, runFlow, canSend } = require('../../lib/mail');

const ID = /^[a-z0-9]{6,40}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function readJsonBlob(path) {
  const r = await get(path, { access: 'private' }).catch(() => null);
  return r && r.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : null;
}

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  if (req.method === 'GET') return res.status(200).json({ items: await listOutbox(), canSend: canSend() });
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};

  // Crear un borrador desde una reserva y un tipo de correo
  if (b.action === 'compose') {
    if (!ID.test(String(b.requestId || ''))) return res.status(400).json({ error: 'Reserva inválida' });
    const item = await readJsonBlob('requests/' + b.requestId + '.json');
    if (!item) return res.status(404).json({ error: 'Reserva no encontrada' });
    const msg = await runFlow(String(b.flow || ''), item, { force: true, draftOnly: true });
    if (!msg) return res.status(400).json({ error: 'Ese correo no aplica (¿el cliente tiene correo?)' });
    return res.status(200).json({ ok: true, item: msg });
  }

  if (!ID.test(String(b.id || ''))) return res.status(400).json({ error: 'Correo inválido' });
  const msg = await readJsonBlob('outbox/' + b.id + '.json');
  if (!msg) return res.status(404).json({ error: 'No encontrado' });
  if (msg.status === 'enviado') return res.status(400).json({ error: 'Este correo ya se envió' });

  if (b.subject !== undefined) msg.subject = String(b.subject).slice(0, 200);
  if (b.body !== undefined) msg.body = String(b.body).slice(0, 5000);
  if (b.to !== undefined) {
    const to = String(b.to).trim();
    if (!EMAIL.test(to)) return res.status(400).json({ error: 'Destinatario inválido' });
    msg.to = to;
  }
  msg.updatedAt = new Date().toISOString();

  if (b.action === 'discard') msg.status = 'descartado';
  else if (b.action === 'restore') msg.status = 'borrador';
  else if (b.action === 'markSent') { msg.status = 'enviado'; msg.sentAt = msg.updatedAt; msg.manual = true; }
  else if (b.action === 'send') {
    if (!canSend()) return res.status(400).json({ error: 'El envío automático no está configurado. Usa “Abrir en mi correo”.' });
    try { await sendNow(msg); msg.status = 'enviado'; msg.sentAt = new Date().toISOString(); delete msg.error; }
    catch (e) { msg.status = 'error'; msg.error = String(e.message || e).slice(0, 300); }
  }
  await saveOutbox(msg);
  res.status(200).json({ ok: true, item: msg });
};
