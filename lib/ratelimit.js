const crypto = require('crypto');
const { readJson, writeJson } = require('./store');

function clientIp(req) {
  const h = req.headers || {};
  const fwd = String(h['x-forwarded-for'] || '').split(',')[0].trim();
  return String(h['x-real-ip'] || fwd || 'unknown');
}

// Limita peticiones por IP. Guarda solo un hash de la IP, no la IP en claro.
// Devuelve true si la IP superó el límite. Si el almacenamiento falla, deja pasar (no bloquea clientes reales).
async function limited(req, name, max, windowSec) {
  try {
    const hash = crypto.createHash('sha256').update(clientIp(req)).digest('hex').slice(0, 24);
    const key = `ratelimit/${name}-${hash}.json`;
    const now = Date.now();
    const cur = await readJson(key, null);
    if (!cur || now - cur.start > windowSec * 1000) {
      await writeJson(key, { start: now, count: 1 });
      return false;
    }
    if (cur.count >= max) return true;
    cur.count += 1;
    await writeJson(key, cur);
    return false;
  } catch (e) {
    return false;
  }
}

module.exports = { limited, clientIp };
