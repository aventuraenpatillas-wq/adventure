const { get } = require('@vercel/blob');
const { isAdmin, sameOrigin } = require('../../lib/auth');
const { complete } = require('../../lib/ai');
const { loadConfig, vars } = require('../../lib/mail');

function system(settings) {
  return 'Eres el asistente de Adventure and Water Sports, un operador de tours (kayak, snorkel, jet ski, senderismo) en Puerto Rico que sale de Patillas. ' +
    'Escribes correos cortos, cálidos y claros para clientes, en el idioma del cliente (español por defecto, inglés si el cliente escribió en inglés). ' +
    'No inventes precios, horarios, políticas ni datos que no te den. Si falta un dato, di que se confirma por WhatsApp. ' +
    'Contacto: WhatsApp 787-710-4297. Los precios son más IVU 11.5%. ' +
    (settings.paymentInfo ? 'Información de pago: ' + settings.paymentInfo + ' ' : '') +
    'Responde SOLO con JSON válido: {"subject":"...","body":"..."} (body en texto plano con saltos de línea).';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};
  const { flows, settings } = await loadConfig();
  let item = null;
  if (b.requestId && /^[a-z0-9]+$/.test(b.requestId)) {
    const r = await get('requests/' + b.requestId + '.json', { access: 'private' }).catch(() => null);
    if (r && r.statusCode === 200) item = JSON.parse(await new Response(r.stream).text());
  }
  const flow = flows[b.flow] || null;
  const parts = [];
  if (flow) parts.push('Tipo de correo: ' + flow.label + ' (' + flow.when + ').\nTexto actual:\nAsunto: ' + (b.subject || flow.subject) + '\n' + (b.body || flow.body));
  if (item) {
    const v = vars(item, settings);
    parts.push('Datos de la reserva: tour ' + v.tour + ', fecha ' + v.fecha + ', hora ' + v.hora + ', ' + v.personas + ' persona(s), cliente ' + v.nombre_completo + ', estado ' + item.status +
      (item.notes ? ', notas del cliente: "' + String(item.notes).slice(0, 500) + '"' : '') + '.');
    parts.push('Escribe el correo final para este cliente, sin variables entre llaves.');
  } else if (flow) {
    parts.push('Mejora esta plantilla. Conserva las variables entre llaves ({nombre}, {tour}, {fecha}, {hora}, {personas}, {pago}, {resena_google}, {resena_tripadvisor}) donde apliquen.');
  }
  if (b.instructions) parts.push('Instrucciones del dueño: ' + String(b.instructions).slice(0, 800));
  if (!parts.length) return res.status(400).json({ error: 'Falta qué redactar' });
  try {
    const txt = await complete(system(settings), parts.join('\n\n'));
    const m = txt.match(/\{[\s\S]*\}/);
    const j = JSON.parse(m ? m[0] : txt);
    res.status(200).json({ subject: String(j.subject || '').slice(0, 200), body: String(j.body || '').slice(0, 5000) });
  } catch (e) {
    res.status(502).json({ error: 'No se pudo redactar con IA: ' + String(e.message || e).slice(0, 200) });
  }
};
