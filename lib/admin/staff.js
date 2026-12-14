const { listHandler, str } = require('../crud');
const COLORS = ['#2563EB', '#16A34A', '#DB2777', '#EA580C', '#7C3AED', '#0891B2', '#CA8A04', '#DC2626'];
module.exports = listHandler('config/staff.json', (b, prev, list) => {
  const name = str(b.name, 80);
  if (!name) throw new Error('Falta el nombre');
  return {
    name, phone: str(b.phone, 40), role: str(b.role, 40) || 'Guía', notes: str(b.notes, 300), active: b.active !== false,
    color: COLORS.includes(b.color) ? b.color : (prev && prev.color) || COLORS[list.length % COLORS.length],
  };
}, { max: 200 });
