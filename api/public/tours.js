const { get } = require('@vercel/blob');
const { readJson } = require('../../lib/store');

module.exports = async (req, res) => {
  const overrides = await readJson('config/tours.json', {});

  // Foto subida desde el panel: /api/public/tours?img=<pk>&v=<versión>
  if (req.query && req.query.img) {
    const pk = String(req.query.img);
    const o = overrides[pk];
    if (!/^(\d{1,12}|c[0-9a-f]{10})$/.test(pk) || !o || !o.photoV) return res.status(404).end();
    const ext = o.photoType === 'png' ? 'png' : o.photoType === 'webp' ? 'webp' : 'jpg';
    const r = await get('tours/photos/' + pk + '.' + ext, { access: 'private' }).catch(() => null);
    if (!r || r.statusCode !== 200) return res.status(404).end();
    const buf = Buffer.from(await new Response(r.stream).arrayBuffer());
    res.setHeader('Content-Type', 'image/' + (ext === 'jpg' ? 'jpeg' : ext));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.status(200).send(buf);
  }

  // Solo lo que el sitio necesita mostrar
  const pub = {};
  Object.keys(overrides).forEach((pk) => {
    const o = overrides[pk];
    pub[pk] = {
      name: o.name, description: o.description, duration: o.duration, category: o.category,
      price: o.price, priceNote: o.priceNote, hidden: o.hidden, featured: o.featured, order: o.order,
      nameEn: o.nameEn || undefined, descriptionEn: o.descriptionEn || undefined, durationEn: o.durationEn || undefined,
      custom: o.custom || undefined, fhUrl: o.custom ? o.fhUrl || undefined : undefined,
      photo: o.photoV ? '/api/public/tours?img=' + pk + '&v=' + o.photoV : undefined,
    };
  });
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
  res.status(200).json({ overrides: pub });
};
