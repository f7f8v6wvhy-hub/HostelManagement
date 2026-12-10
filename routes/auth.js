const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const wrap = require('../utils/wrap');
const { requireLogin } = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email || '').toLowerCase().trim() });
  const ok = user && (await bcrypt.compare(password || '', user.password));
  if (!ok) return res.status(401).json({ message: 'Wrong email or password.' });
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role, gender: user.gender } });
}));

router.get('/me', requireLogin, wrap(async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');
  if (!user) return res.status(401).json({ message: 'Account no longer exists.' });
  res.json(user);
}));
module.exports = router;
