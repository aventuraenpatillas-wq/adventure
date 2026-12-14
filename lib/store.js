const { get, put } = require('@vercel/blob');

async function readJson(pathname, fallback) {
  try {
    const r = await get(pathname, { access: 'private' });
    if (!r || r.statusCode !== 200) return fallback;
    return JSON.parse(await new Response(r.stream).text());
  } catch (e) {
    return fallback;
  }
}

async function writeJson(pathname, data) {
  await put(pathname, JSON.stringify(data), {
    access: 'private',
    contentType: 'application/json',
    allowOverwrite: true,
  });
}

module.exports = { readJson, writeJson };
