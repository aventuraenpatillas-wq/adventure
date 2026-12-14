// Facturas: numeración, totales con IVU, enlace privado y creación desde una reserva.
const crypto = require('crypto');
const { get, put, list } = require('@vercel/blob');
const { readJson, writeJson } = require('./store');

const SITE = 'https://www.adventureandwatersports.com';
const STATUSES = ['borrador', 'enviada', 'pagada', 'anulada'];
const METHODS = ['', 'efectivo', 'tarjeta', 'paypal', 'zelle', 'venmo', 'ath movil', 'transferencia', 'fareharbor', 'otro'];

const DEFAULT_SETTINGS = {
  businessName: 'Adventure and Water Sports',
  address: 'Villa Pesquera, El Bajo, Patillas, PR 00723',
  phone: '787-710-4297',
  email: '',
  taxId: '',
  prefix: 'AWS-',
  ivuRate: 11.5,
  autoCreate: true,
  footer: '¡Gracias por escogernos! Te esperamos en tu próxima aventura.',
};

async function loadSettings() { return { ...DEFAULT_SETTINGS, ...(await readJson('config/invoices.json', {})) }; }
async function saveSettings(s) { await writeJson('config/invoices.json', s); }

function secret() { return process.env.CLIENT_LINK_SECRET || ''; }
function tokenFor(id) { return secret() ? crypto.createHmac('sha256', secret()).update('invoice:' + id).digest('base64url').slice(0, 22) : ''; }
function validToken(id, t) {
  const good = tokenFor(id);
  return !!good && typeof t === 'string' && t.length === good.length && crypto.timingSafeEqual(Buffer.from(good), Buffer.from(t));
}
function publicUrl(id) { const t = tokenFor(id); return t ? SITE + '/factura.html?i=' + id + '&t=' + t : ''; }

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
function totals(inv) {
  const subtotal = r2((inv.items || []).reduce((a, it) => a + r2(it.qty) * r2(it.price), 0));
  const discount = Math.min(r2(inv.discount), subtotal);
  const base = r2(subtotal - discount);
  const ivu = inv.taxable ? r2(base * (Number(inv.ivuRate) || 0) / 100) : 0;
  return { subtotal, discount, ivu, total: r2(base + ivu) };
}

function clean(b, prev) {
  const s = (v, m) => String(v == null ? '' : v).trim().slice(0, m);
  const inv = { ...(prev || {}) };
  if (b.client !== undefined) {
    const c = b.client || {};
    inv.client = { name: s(c.name, 120), email: s(c.email, 120).toLowerCase(), phone: s(c.phone, 40), address: s(c.address, 200) };
  }
  if (b.items !== undefined) {
    inv.items = (Array.isArray(b.items) ? b.items : []).slice(0, 40).map((it) => ({
      desc: s(it.desc, 200), qty: Math.max(0, Math.min(9999, r2(it.qty))), price: Math.max(0, Math.min(100000, r2(it.price))),
    })).filter((it) => it.desc || it.price);
  }
  ['notes'].forEach((k) => { if (b[k] !== undefined) inv[k] = s(b[k], 800); });
  if (b.date !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(b.date)) inv.date = b.date;
  if (b.dueDate !== undefined) inv.dueDate = /^\d{4}-\d{2}-\d{2}$/.test(b.dueDate) ? b.dueDate : '';
  if (b.discount !== undefined) inv.discount = Math.max(0, r2(b.discount));
  if (b.taxable !== undefined) inv.taxable = !!b.taxable;
  if (b.method !== undefined && METHODS.includes(String(b.method))) inv.method = String(b.method);
  if (b.status !== undefined && STATUSES.includes(b.status)) inv.status = b.status;
  if (b.requestId !== undefined && /^[a-z0-9]{0,40}$/.test(String(b.requestId))) inv.requestId = String(b.requestId);
  return inv;
}

async function nextNumber(settings) {
  const seq = await readJson('config/invoice-seq.json', { n: 0 });
  seq.n = (seq.n || 0) + 1;
  await writeJson('config/invoice-seq.json', seq);
  return settings.prefix + String(seq.n).padStart(4, '0');
}

async function save(inv) {
  inv.updatedAt = new Date().toISOString();
  Object.assign(inv, totals(inv));
  await put('invoices/' + inv.id + '.json', JSON.stringify(inv), { access: 'private', contentType: 'application/json', allowOverwrite: true });
  return inv;
}

async function create(body) {
  const settings = await loadSettings();
  const now = new Date();
  const inv = clean(body, {
    id: Date.now().toString(36) + crypto.randomBytes(4).toString('hex'),
    createdAt: now.toISOString(), date: now.toISOString().slice(0, 10), dueDate: '',
    status: 'borrador', taxable: true, ivuRate: settings.ivuRate, discount: 0, items: [], client: {}, notes: '', method: '', auto: !!body.auto,
  });
  if (!inv.client || !inv.client.name) throw new Error('Falta el nombre del cliente');
  if (!inv.items.length) throw new Error('Agrega al menos una línea');
  inv.number = await nextNumber(settings);
  if (inv.status === 'pagada') inv.paidAt = now.toISOString();
  return save(inv);
}

async function read(id) {
  if (!/^[a-z0-9]{8,40}$/.test(String(id || ''))) return null;
  const r = await get('invoices/' + id + '.json', { access: 'private' }).catch(() => null);
  return r && r.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : null;
}

async function all() {
  const out = [];
  let cursor;
  do {
    const page = await list({ prefix: 'invoices/', cursor, limit: 1000 });
    const got = await Promise.all(page.blobs.map(async (b) => {
      const r = await get(b.pathname, { access: 'private' }).catch(() => null);
      return r && r.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : null;
    }));
    got.forEach((x) => x && out.push(x));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

// Factura a partir de una reserva pagada. El monto cobrado ya incluye el IVU.
async function fromRequest(item, extra) {
  const settings = await loadSettings();
  const amount = r2(item.amount);
  const rate = Number(settings.ivuRate) || 0;
  const base = rate ? r2(amount / (1 + rate / 100)) : amount;
  return create({
    auto: !!(extra && extra.auto), requestId: item.id, status: (extra && extra.status) || 'pagada', taxable: rate > 0, method: (extra && extra.method) || '',
    client: { name: item.name, email: item.email, phone: item.phone },
    items: [{ desc: item.tour + ' · ' + item.date + ' · ' + item.guests + ' persona(s)', qty: 1, price: base }],
  });
}

module.exports = { STATUSES, METHODS, loadSettings, saveSettings, totals, clean, create, save, read, all, fromRequest, tokenFor, validToken, publicUrl };
