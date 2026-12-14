// Aviso por WhatsApp al dueño (opcional) con CallMeBot: CALLMEBOT_PHONE y CALLMEBOT_APIKEY en Vercel.
async function whatsapp(text) {
  const phone = process.env.CALLMEBOT_PHONE, key = process.env.CALLMEBOT_APIKEY;
  if (!phone || !key) return false;
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch('https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(phone) + '&text=' + encodeURIComponent(String(text).slice(0, 900)) + '&apikey=' + encodeURIComponent(key), { signal: ctl.signal });
    clearTimeout(t); return r.ok;
  } catch (e) { return false; }
}
module.exports = { whatsapp };
