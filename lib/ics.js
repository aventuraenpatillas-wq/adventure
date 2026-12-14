// Lee un calendario ICS (por ejemplo, el de FareHarbor) y devuelve eventos con fecha y hora de Puerto Rico.
function unescape(s) { return String(s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1'); }
function prLocal(v, params) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(v || ''); if (!m) return null;
  if (!m[4]) return { date: m[1] + '-' + m[2] + '-' + m[3], time: '' };
  let d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
  if (!m[7] && !/TZID=America\/(Puerto_Rico|La_Paz|Santo_Domingo)/i.test(params || '')) { /* hora local sin zona: tomarla tal cual */ }
  else if (m[7]) d = new Date(d.getTime() - 4 * 3600 * 1000); // UTC → Puerto Rico (UTC-4)
  const iso = d.toISOString();
  const h = +iso.slice(11, 13), min = iso.slice(14, 16);
  return { date: iso.slice(0, 10), time: (h % 12 || 12) + ':' + min + (h < 12 ? ' a. m.' : ' p. m.') };
}
function parse(text) {
  const lines = String(text || '').replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const out = []; let ev = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { ev = {}; continue; }
    if (line === 'END:VEVENT') { if (ev && ev.start) out.push(ev); ev = null; continue; }
    if (!ev) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const head = line.slice(0, i), val = line.slice(i + 1), name = head.split(';')[0].toUpperCase();
    if (name === 'DTSTART') ev.start = prLocal(val, head);
    else if (name === 'SUMMARY') ev.summary = unescape(val).slice(0, 300);
    else if (name === 'DESCRIPTION') ev.description = unescape(val).slice(0, 1500);
    else if (name === 'UID') ev.uid = val.slice(0, 200);
    else if (name === 'LOCATION') ev.location = unescape(val).slice(0, 200);
  }
  return out.map((e) => {
    const g = /(\d+)\s*(?:pax|guests?|personas?|people|customers?|clientes?)/i.exec((e.summary || '') + ' ' + (e.description || ''));
    return { uid: e.uid, date: e.start.date, time: e.start.time, summary: e.summary || 'Reserva', description: e.description || '', guests: g ? +g[1] : null };
  });
}
module.exports = { parse };
