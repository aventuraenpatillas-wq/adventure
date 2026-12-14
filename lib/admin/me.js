module.exports = async (req, res) => res.status(200).json(req.adminUser || { user: 'owner', role: 'owner', name: 'Dueño' });
