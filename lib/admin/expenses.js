const { listHandler, str, num, date } = require('../crud');
const CATS = ['Gasolina', 'Mantenimiento', 'Equipo', 'Personal', 'Comida', 'Publicidad', 'Seguros', 'Permisos', 'Renta', 'Comisiones', 'Otro'];
module.exports = listHandler('config/expenses.json', (b) => {
  const amount = num(b.amount, 0.01, 1000000, null);
  if (amount === null) throw new Error('Monto inválido');
  const d = date(b.date); if (!d) throw new Error('Fecha inválida');
  return { date: d, amount, category: CATS.includes(b.category) ? b.category : 'Otro', note: str(b.note, 200), tour: str(b.tour, 120) };
}, { max: 10000 });
module.exports.CATS = CATS;
