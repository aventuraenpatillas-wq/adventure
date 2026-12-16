// Nombre del tour en inglés: lo que pusiste en el panel (nameEn) o la traducción del catálogo.
const { readJson } = require('./store');
const base = require('../data/tours-en.json');
const catalog = require('../data/tours-catalog.json');

async function tourEn(name) {
  if (!name) return '';
  const ov = await readJson('config/tours.json', {}).catch(() => ({}));
  for (const pk of Object.keys(ov)) {
    const o = ov[pk];
    if (o && o.nameEn && (o.name === name || (!o.name && (catalog.find((c) => c.pk === pk) || {}).name === name))) return o.nameEn;
  }
  return base[name] || '';
}
module.exports = { tourEn };
