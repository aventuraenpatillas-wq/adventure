const { list } = require('@vercel/blob');
const { isAdmin } = require('../../lib/auth');

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  const checks = [];
  const pass = process.env.ADMIN_PASSWORD || '';
  checks.push({ name: 'Contraseña del panel (ADMIN_PASSWORD)', ok: pass.length >= 12, detail: pass ? (pass.length >= 12 ? 'Configurada' : 'Muy corta: usa 12 caracteres o más') : 'Falta' });
  checks.push({ name: 'Almacenamiento de reservas (BLOB_READ_WRITE_TOKEN)', ok: !!process.env.BLOB_READ_WRITE_TOKEN, detail: process.env.BLOB_READ_WRITE_TOKEN ? 'Configurado' : 'Falta' });
  try {
    await list({ prefix: 'requests/', limit: 1 });
    checks.push({ name: 'Conexión al almacenamiento', ok: true, detail: 'Responde correctamente' });
  } catch (e) {
    checks.push({ name: 'Conexión al almacenamiento', ok: false, detail: 'Error: ' + (e.message || 'desconocido') });
  }
  try {
    const r = await fetch('https://www.adventureandwatersports.com/', { redirect: 'follow' });
    const html = await r.text();
    checks.push({ name: 'Sitio público responde', ok: r.status === 200, detail: 'HTTP ' + r.status });
    checks.push({ name: 'Formulario de reserva directa publicado', ok: html.includes('direct-modal'), detail: html.includes('direct-modal') ? 'Presente' : 'No encontrado' });
  } catch (e) {
    checks.push({ name: 'Sitio público responde', ok: false, detail: 'No se pudo consultar' });
  }
  const mailOk = !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  checks.push({ name: 'Envío automático de correos (RESEND_API_KEY + EMAIL_FROM)', ok: mailOk, detail: mailOk ? 'Configurado' : 'Pendiente: los correos quedan como borradores en Correos' });
  const aiOk = !!(process.env.ANTHROPIC_API_KEY || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
  checks.push({ name: 'Redacción con IA', ok: aiOk, detail: aiOk ? 'Disponible' : 'Pendiente: falta ANTHROPIC_API_KEY o AI_GATEWAY_API_KEY' });
  checks.push({ name: 'Clave de la tarea diaria (CRON_SECRET)', ok: !!process.env.CRON_SECRET, detail: process.env.CRON_SECRET ? 'Configurada' : 'Recomendado: agrégala para proteger los recordatorios diarios' });
  checks.push({ name: 'API de FareHarbor (FAREHARBOR_API_KEY)', ok: !!process.env.FAREHARBOR_API_KEY, detail: process.env.FAREHARBOR_API_KEY ? 'Configurada' : 'Pendiente: aún no la conectas' });
  res.status(200).json({ checkedAt: new Date().toISOString(), checks });
};
