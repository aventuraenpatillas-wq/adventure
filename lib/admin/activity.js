const { month } = require('../activity');
module.exports = async (req, res) => {
  const m = String((req.query && req.query.month) || new Date().toISOString().slice(0, 7));
  res.status(200).json({ month: m, items: await month(m) });
};
