const crypto = require('crypto');
function feedToken() { const s = process.env.CLIENT_LINK_SECRET || ''; return s ? crypto.createHmac('sha256', s).update('calendar-feed').digest('base64url').slice(0, 24) : ''; }
function feedUrl() { const t = feedToken(); return t ? 'https://www.adventureandwatersports.com/api/public/calendar?t=' + t : ''; }
module.exports = { feedToken, feedUrl };
