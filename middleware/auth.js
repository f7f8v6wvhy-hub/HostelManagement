const jwt = require('jsonwebtoken');

function requireLogin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Please log in.' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (e) {
    res.status(401).json({ message: 'Login expired. Please log in again.' });
  }
}

// Only lets wardens through (use after requireLogin).
function requireWarden(req, res, next) {
  if (req.user.role !== 'warden') return res.status(403).json({ message: 'Only wardens can do this.' });
  next();
}
module.exports = { requireLogin, requireWarden };
