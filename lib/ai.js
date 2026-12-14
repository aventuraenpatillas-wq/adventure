// Redacción con IA. Usa ANTHROPIC_API_KEY si existe; si no, el AI Gateway de Vercel.
function aiReady() { return !!(process.env.ANTHROPIC_API_KEY || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN); }

async function complete(system, prompt) {
  if (process.env.ANTHROPIC_API_KEY) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-haiku-5-5', max_tokens: 900, system, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!r.ok) throw new Error('IA ' + r.status + ': ' + (await r.text()).slice(0, 200));
    const j = await r.json();
    return (j.content || []).map((c) => c.text || '').join('');
  }
  const token = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!token) throw new Error('La IA no está configurada');
  const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.AI_MODEL || 'anthropic/claude-haiku-5.5', max_tokens: 900, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }),
  });
  if (!r.ok) throw new Error('IA ' + r.status + ': ' + (await r.text()).slice(0, 200));
  const j = await r.json();
  return ((j.choices || [])[0] || {}).message ? j.choices[0].message.content : '';
}

module.exports = { aiReady, complete };
