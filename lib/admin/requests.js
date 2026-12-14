const { list, get } = require('@vercel/blob');
const { isAdmin } = require('../../lib/auth');
const { clientUrl, code } = require('../../lib/clientlink');

async function readJson(pathname) {
  const result = await get(pathname, { access: 'private' });
  if (!result || result.statusCode !== 200) return null;
  return JSON.parse(await new Response(result.stream).text());
}

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  const { blobs } = await list({ prefix: 'requests/', limit: 500 });
  const items = (await Promise.all(blobs.map((b) => readJson(b.pathname)))).filter(Boolean);
  items.forEach((it) => { it.clientLink = clientUrl(it.id); it.code = code(it.id); });
  items.sort((x, y) => (x.createdAt < y.createdAt ? 1 : -1));
  res.status(200).json({ items });
};
