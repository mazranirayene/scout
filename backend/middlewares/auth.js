const jwt = require('jsonwebtoken');
const User = require('../Models/User');

const protect = async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists' });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired session, please sign in again' });
  }
};

const requireActive = (req, res, next) => {
  if (req.user && req.user.status === 'active') {
    return next();
  }
  return res.status(403).json({
    message: 'Your account is not active. Only the landing page is accessible until activation.',
    code: 'ACCOUNT_INACTIVE',
  });
};

const requireRole = (...allowedRoles) => (req, res, next) => {
  const userRoles = req.user?.roles || [];
  if (userRoles.some((role) => allowedRoles.includes(role))) {
    return next();
  }
  return res.status(403).json({ message: 'You do not have permission to perform this action' });
};

module.exports = { protect, requireActive, requireRole };
