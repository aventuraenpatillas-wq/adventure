// Pronóstico para Patillas (Open-Meteo, sin clave): viento, lluvia y olas por día.
const { isAdmin } = require('../auth');
const LAT = 17.97, LON = -66.01;

module.exports = async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'No autorizado' });
  try {
    const w = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + LAT + '&longitude=' + LON +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max&timezone=America%2FPuerto_Rico&forecast_days=7&wind_speed_unit=kmh');
    if (!w.ok) throw new Error('clima ' + w.status);
    const d = (await w.json()).daily;
    let waves = {};
    try {
      const m = await fetch('https://marine-api.open-meteo.com/v1/marine?latitude=' + LAT + '&longitude=' + LON + '&daily=wave_height_max&timezone=America%2FPuerto_Rico&forecast_days=7');
      if (m.ok) { const md = (await m.json()).daily; md.time.forEach((t, i) => { waves[t] = md.wave_height_max[i]; }); }
    } catch (e) { /* olas opcional */ }
    const days = d.time.map((t, i) => {
      const wind = d.wind_speed_10m_max[i], gust = d.wind_gusts_10m_max[i], rain = d.precipitation_probability_max[i], wave = waves[t];
      const risk = wind >= 35 || gust >= 50 || (wave != null && wave >= 2) ? 'alto' : wind >= 25 || gust >= 40 || rain >= 70 || (wave != null && wave >= 1.3) ? 'medio' : 'bajo';
      return { date: t, code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], rain, wind, gust, wave: wave == null ? null : wave, risk };
    });
    res.status(200).json({ days, source: 'Open-Meteo' });
  } catch (e) {
    res.status(502).json({ error: 'No se pudo obtener el clima ahora' });
  }
};
