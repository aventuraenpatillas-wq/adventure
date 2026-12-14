// Registro de actividad del panel: quién hizo qué y cuándo (un archivo por mes).
const { readJson, writeJson } = require('./store');
async function log(entry) {
  try {
    const m = new Date().toISOString().slice(0, 7), path = 'logs/' + m + '.json';
    const list = await readJson(path, []);
    list.unshift({ at: new Date().toISOString(), ...entry });
    await writeJson(path, list.slice(0, 5000));
  } catch (e) { /* el registro nunca bloquea */ }
}
async function month(m) { return /^\d{4}-\d{2}$/.test(m) ? readJson('logs/' + m + '.json', []) : []; }
module.exports = { log, month };
