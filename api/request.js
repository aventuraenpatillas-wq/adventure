const crypto = require('crypto');
const { put, list, get } = require('@vercel/blob');
const { readJson } = require('../lib/store');
const catalog = require('../data/tours-catalog.json');
const coupons = require('../lib/coupons');
const { whatsapp } = require('../lib/notify');
const { limited } = require('../lib/ratelimit');
const { runFlow } = require('../lib/mail');
const { tokenFor, code } = require('../lib/clientlink');

const { firstBookable } = require('../lib/dayspots');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers.origin) {
    try { if (new URL(req.headers.origin).host !== req.headers.host) return res.status(403).json({ error: 'Origen no permitido' }); } catch (e) { return res.status(403).json({ error: 'Origen no permitido' }); }
  }
  const b = req.body || {};
  // Campo trampa: los humanos no lo ven; si viene lleno es un bot. Respondemos OK sin guardar.
  if (b.website) return res.status(200).json({ ok: true });
  // Máximo 5 solicitudes por IP cada 10 minutos.
  if (await limited(req, 'request', 5, 600)) {
    return res.status(429).json({ error: 'Demasiadas solicitudes. Intenta de nuevo en unos minutos o escríbenos por WhatsApp.' });
  }
  const clean = (v, max) => String(v || '').trim().slice(0, max);
  const r = {
    tour: clean(b.tour, 120),
    date: clean(b.date, 10),
    time: clean(b.time, 40),
    guests: parseInt(b.guests, 10) || 0,
    name: clean(b.name, 100),
    phone: clean(b.phone, 40),
    email: clean(b.email, 120),
    notes: clean(b.notes, 600),
  };
  if (!r.tour || !r.date || !r.name || !r.phone || !r.email || r.guests < 1) {
    return res.status(400).json({ error: 'Faltan datos' });
  }
  if (r.guests > 200) return res.status(400).json({ error: 'Para más de 200 personas escríbenos por WhatsApp' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || isNaN(Date.parse(r.date))) return res.status(400).json({ error: 'Fecha inválida' });
  const days = (Date.parse(r.date) - Date.now()) / 86400000;
  if (days < -2 || days > 730) return res.status(400).json({ error: 'Fecha inválida' });
  // Todas las reservas con 24 horas de anticipación: el cliente escoge mañana o tarde (no una hora exacta),
  // así que el primer día válido es pasado mañana en hora de Puerto Rico.
  if (r.date < firstBookable()) return res.status(400).json({ error: 'Reservamos con 24 horas de anticipación. Escoge otra fecha o escríbenos por WhatsApp.' });
  if (!/^\S+@\S+\.\S+$/.test(r.email)) return res.status(400).json({ error: 'Correo inválido' });

  // Cupo por día del tour (si lo pusiste en el panel)
  const ov = await readJson('config/tours.json', {});
  const t = catalog.find((c) => c.name === r.tour || (ov[c.pk] && ov[c.pk].name === r.tour))
    || Object.keys(ov).filter((k) => ov[k] && ov[k].custom && ov[k].name === r.tour).map((k) => ({ pk: k }))[0];
  const cap = t && ov[t.pk] && ov[t.pk].capacity;
  if (cap) {
    let used = 0, cursor;
    do {
      const page = await list({ prefix: 'requests/', cursor, limit: 1000 });
      const got = await Promise.all(page.blobs.map(async (bl) => {
        const x = await get(bl.pathname, { access: 'private' }).catch(() => null);
        return x && x.statusCode === 200 ? JSON.parse(await new Response(x.stream).text()) : null;
      }));
      got.forEach((x) => { if (x && x.date === r.date && x.tour === r.tour && (x.status === 'aprobada' || x.status === 'pendiente')) used += Number(x.guests) || 0; });
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    const left = cap - used;
    if (r.guests > left) {
      return res.status(409).json({ error: left > 0 ? 'Solo quedan ' + left + ' espacios para ese día. Cambia la cantidad o escoge otra fecha.' : 'Ese día ya está lleno. Escoge otra fecha o escríbenos por WhatsApp.' });
    }
  }

  // Cupón o tarjeta de regalo (opcional)
  let coupon = null;
  if (b.coupon) {
    const u = await coupons.useCode(b.coupon, new Date().toISOString().slice(0, 10));
    if (u.error) return res.status(400).json({ error: u.error });
    coupon = u.coupon;
  }
  // Afiliado (enlace ?ref=CODIGO)
  let affiliate = '';
  if (b.ref) {
    const code = String(b.ref).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
    const aff = (await readJson('config/affiliates.json', [])).find((a) => a.code === code && a.active);
    if (aff) affiliate = aff.id;
  }

  const id = Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
  const item = { id, createdAt: new Date().toISOString(), status: 'pendiente', ...r };
  if (coupon) item.coupon = coupon;
  if (affiliate) item.affiliate = affiliate;
  await put(`requests/${id}.json`, JSON.stringify(item), {
    access: 'private',
    contentType: 'application/json',
  });
  // Correos: confirmación al cliente y aviso para el dueño. Si fallan, la solicitud ya quedó guardada.
  for (const flow of ['recibida', 'aviso_admin']) {
    try { await runFlow(flow, item); } catch (e) { console.error('mail', flow, e && e.message); }
  }
  await whatsapp('🆕 Nueva solicitud: ' + item.tour + ' · ' + item.date + ' · ' + item.guests + ' pers. · ' + item.name + ' · ' + item.phone + ' — adventureandwatersports.com/admin.html');
  res.status(200).json({ ok: true, id, code: code(id), link: '/mi-reserva.html?r=' + id + '&t=' + tokenFor(id) });
};
