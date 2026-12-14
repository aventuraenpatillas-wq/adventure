const crypto = require('crypto');

function sign() {
  return crypto.createHmac('sha256', process.env.ADMIN_PASSWORD || '').update('admin-session').digest('hex');
}

function isAdmin(req) {
  const c = req.headers.cookie || '';
  const m = c.match(/(?:^|;\s*)adm=([^;]+)/);
  return !!process.env.ADMIN_PASSWORD && !!m && m[1] === sign();
}

module.exports = { sign, isAdmin };
