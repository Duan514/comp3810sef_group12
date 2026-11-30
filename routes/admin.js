// Administrator console: /admin
// Manages user accounts (edit / role / verify / password / delete) and every listing on the market.
const express = require('express');
const User = require('../models/User');
const Item = require('../models/Item');
const requireLogin = require('../middleware/auth');
const requireAdmin = require('../middleware/auth').requireAdmin;
const { removeImageUrls, toArray } = require('../middleware/upload');

const router = express.Router();

// An account counts as online when it was active within the last 5 minutes
const ONLINE_WINDOW = 5 * 60 * 1000;

// Load everything the console shows, then render admin.ejs
async function renderAdmin(req, res, extra) {
  const users = await User.find({}).sort({ createdAt: 1 }).lean();
  const items = await Item.find({}).sort({ createdAt: -1 }).populate('seller', 'username').lean();

  // Count the listings of every account
  const itemCount = {};
  items.forEach((item) => {
    const key = item.seller ? String(item.seller._id) : 'none';
    itemCount[key] = (itemCount[key] || 0) + 1;
  });

  // Online accounts + small summary used by the console header
  const now = Date.now();
  const onlineIds = users
    .filter((user) => user.lastSeenAt && now - new Date(user.lastSeenAt).getTime() < ONLINE_WINDOW)
    .map((user) => String(user._id));
  const stats = {
    total: users.length,
    verified: users.filter((user) => user.isVerified).length,
    admins: users.filter((user) => user.role === 'admin').length,
    online: onlineIds.length,
    items: items.length
  };

  res.render('admin', {
    me: req.session.user,
    users,
    items,
    itemCount,
    onlineIds,
    stats,
    onlineWindow: ONLINE_WINDOW,
    notice: (req.query && req.query.notice) || null,
    error: (extra && extra.error) || null,
    form: (extra && extra.form) || null
  });
}

// GET /admin - dashboard with the user table and the listing table
router.get('/admin', requireLogin, requireAdmin, async (req, res) => {
  await renderAdmin(req, res);
});

// POST /admin/users/:id/update - change username / email / role / verification / password
router.post('/admin/users/:id/update', requireLogin, requireAdmin, async (req, res) => {
  const body = req.body || {};
  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).send('User not found');

  const username = String(body.username || '').trim();
  const email = String(body.email || '').trim();
  const role = body.role === 'admin' ? 'admin' : 'user';
  const isVerified = body.isVerified === 'on' || body.isVerified === 'true';
  const newPassword = String(body.newPassword || '');

  // An administrator must not lock himself out of the console
  const isSelf = target._id.toString() === req.session.user._id.toString();
  if (isSelf && role !== 'admin') {
    return renderAdmin(req, res, { error: 'You cannot remove your own administrator role.' });
  }

  if (!username || !email) {
    return renderAdmin(req, res, { error: 'Username and email are required.', form: { id: target._id.toString() } });
  }

  // Username and email must stay unique
  const clash = await User.findOne({ _id: { $ne: target._id }, $or: [{ username: username }, { email: email }] });
  if (clash) {
    return renderAdmin(req, res, { error: 'Username or email is already used by another account.', form: { id: target._id.toString() } });
  }

  target.username = username;
  target.email = email;
  target.role = role;
  target.isVerified = isVerified;
  if (newPassword) target.password = User.hashPassword(newPassword);
  await target.save();

  // Keep the session in sync when the administrator edits his own account
  if (isSelf) {
    req.session.user.username = target.username;
    req.session.user.role = target.role;
  }

  return res.redirect('/admin?notice=user-updated');
});

// POST /admin/users/:id/delete - remove an account together with all of its listings
router.post('/admin/users/:id/delete', requireLogin, requireAdmin, async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).send('User not found');

  if (target._id.toString() === req.session.user._id.toString()) {
    return renderAdmin(req, res, { error: 'You cannot delete your own account.' });
  }

  // Delete the listings of this user and their photos
  const listings = await Item.find({ seller: target._id }).lean();
  for (const listing of listings) {
    removeImageUrls(toArray(listing.images));
  }
  await Item.deleteMany({ seller: target._id });
  await User.deleteOne({ _id: target._id });

  return res.redirect('/admin?notice=user-deleted');
});

module.exports = router;
