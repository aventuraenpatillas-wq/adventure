const { put } = require('@vercel/blob');
const catalog = require('../../data/tours-catalog.json');
const { readJson, writeJson } = require('../../lib/store');
const { isAdmin, sameOrigin } = require('../../lib/auth');

const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  const overrides = await readJson('config/tours.json', {});
  const merged = () => catalog.map((t) => {
    const o = overrides[t.pk] || {};
    return { ...t, ...o, original: t, photoUrl: o.photoV ? '/api/public/tours?img=' + t.pk + '&v=' + o.photoV : '/' + t.image };
  }).sort((a, b) => (a.order || 999) - (b.order || 999));

  if (req.method === 'GET') return res.status(200).json({ tours: merged() });
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'Origen no permitido' });
  const b = req.body || {};
  const pk = String(b.pk || '');
  const base = catalog.find((t) => t.pk === pk);
  if (!base) return res.status(400).json({ error: 'Tour no existe' });
  const cur = overrides[pk] || {};

  if (b.action === 'photo') {
    // Foto ya reducida en el navegador (JPEG en base64)
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
    if (!m) return res.status(400).json({ error: 'Imagen inválida' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 3 * 1024 * 1024) return res.status(400).json({ error: 'La imagen es muy grande (máx. 3 MB)' });
    await put('tours/photos/' + pk + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]), buf, { access: 'private', contentType: 'image/' + m[1], allowOverwrite: true });
    cur.photoV = Date.now().toString(36);
    cur.photoType = m[1];
    cur.aiImage = false;
  } else if (b.action === 'resetPhoto') {
    delete cur.photoV; delete cur.photoType; delete cur.aiImage;
  } else if (b.action === 'reset') {
    delete overrides[pk];
    await writeJson('config/tours.json', overrides);
    return res.status(200).json({ ok: true, tours: merged() });
  } else if (b.action === 'reorder') {
    const ids = Array.isArray(b.order) ? b.order.map(String).filter((x) => catalog.some((t) => t.pk === x)) : [];
    ids.forEach((id, i) => { overrides[id] = { ...(overrides[id] || {}), order: i + 1 }; });
    await writeJson('config/tours.json', overrides);
    return res.status(200).json({ ok: true, tours: merged() });
  } else {
    if (b.name !== undefined) { const v = str(b.name, 120); if (!v) return res.status(400).json({ error: 'El nombre no puede quedar vacío' }); cur.name = v; }
    if (b.description !== undefined) cur.description = str(b.description, 600);
    if (b.duration !== undefined) cur.duration = str(b.duration, 40);
    if (b.category !== undefined) cur.category = str(b.category, 30);
    if (b.priceNote !== undefined) cur.priceNote = str(b.priceNote, 40);
    if (b.price !== undefined) {
      if (b.price === '' || b.price === null) cur.price = null;
      else { const n = Number(b.price); if (!Number.isFinite(n) || n < 0 || n > 5000) return res.status(400).json({ error: 'Precio inválido' }); cur.price = Math.round(n); }
    }
    if (b.capacity !== undefined) {
      if (b.capacity === '' || b.capacity === null) delete cur.capacity;
      else { const c = parseInt(b.capacity, 10); if (!(c >= 1 && c <= 1000)) return res.status(400).json({ error: 'Capacidad inválida' }); cur.capacity = c; }
    }
    if (b.hidden !== undefined) cur.hidden = !!b.hidden;
    if (b.featured !== undefined) cur.featured = !!b.featured;
    if (b.order !== undefined) { const n = parseInt(b.order, 10); if (n >= 1 && n <= 999) cur.order = n; }
  }
  cur.updatedAt = new Date().toISOString();
  overrides[pk] = cur;
  await writeJson('config/tours.json', overrides);
  res.status(200).json({ ok: true, tours: merged() });
};
