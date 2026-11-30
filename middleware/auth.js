// This middleware function checks if the user is authenticated by verifying if the session contains a user object. 
// It is mounted by routes/items.js and routes/admin.js, so every private page keeps the same login rule.

const User = require('../models/User');

// Only refresh the "last seen" stamp once every 5 minutes to avoid a write on every request
const SEEN_INTERVAL = 5 * 60 * 1000;

// Remember when the account was last active (used by the administrator console)
function touchLastSeen(req) {
  const sessionUser = req.session.user;
  if (!sessionUser || !sessionUser._id) return;

  const now = Date.now();
  const previous = sessionUser.lastSeenAt ? new Date(sessionUser.lastSeenAt).getTime() : 0;
  if (previous && now - previous < SEEN_INTERVAL) return;

  sessionUser.lastSeenAt = new Date(now).toISOString();
  // Fire and forget: a failed stamp must never block the page
  User.updateOne({ _id: sessionUser._id }, { $set: { lastSeenAt: new Date(now) } }).catch(() => {});
}

//Login check: continue when the session holds a user, otherwise send the visitor to /login
function requireLogin(req, res, next) {
  if (req.session && req.session.user) {
    touchLastSeen(req);
    next();
  } else {
    res.redirect("/login");
  }
}

//Role check: only the administrator may continue, normal users get 403
function requireAdmin(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'admin') {
    next();
  } else {
    res.status(403).type('text/plain').send('No permission: administrator only');
  }
}

module.exports = requireLogin;
module.exports.requireAdmin = requireAdmin;
module.exports.touchLastSeen = touchLastSeen;
