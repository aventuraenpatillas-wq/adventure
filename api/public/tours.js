const { readJson } = require('../../lib/store');

module.exports = async (req, res) => {
  const overrides = await readJson('config/tours.json', {});
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
  res.status(200).json({ overrides });
};
