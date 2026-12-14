const { feedUrl } = require('../feed');
module.exports = async (req, res) => res.status(200).json({
  calendarFeed: feedUrl(),
  fareharbor: !!process.env.FAREHARBOR_ICS_URL,
  whatsapp: !!(process.env.CALLMEBOT_PHONE && process.env.CALLMEBOT_APIKEY),
  email: !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
  ai: !!(process.env.ANTHROPIC_API_KEY || process.env.AI_GATEWAY_API_KEY),
});
