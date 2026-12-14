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
  checks.push({ name: 'API de FareHarbor (FAREHARBOR_API_KEY)', ok: !!process.env.FAREHARBOR_API_KEY, detail: process.env.FAREHARBOR_API_KEY ? 'Configurada' : 'Pendiente: aún no la conectas' });
  res.status(200).json({ checkedAt: new Date().toISOString(), checks });
};
