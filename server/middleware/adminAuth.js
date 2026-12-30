// server/middleware/adminAuth.js
const jwt = require('jsonwebtoken');
const { User } = require('../models/user');

const getJwtSecret = () =>
  process.env.JWTPRIVATEKEY || process.env.JWT_SECRET || 'dev_secret_change_me';

function isActingHodCurrentlyActive(user) {
  if (!user || user.isActive === false || !user.isActingHod) return false;
  if (!user.actingHodUntil) return true;
  return new Date(user.actingHodUntil) > new Date();
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.header('Authorization') || req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ message: 'Authentication token missing' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const userId = decoded._id || decoded.id;
    if (!userId) {
      return res.status(401).json({ message: 'Invalid token payload' });
    }

    const user = await User.findById(userId)
      .select('-passwordHash')
      .populate('position')
      .populate('department', 'name code hod actingHod actingHodUntil');

    if (!user) {
      return res.status(401).json({ message: 'Account not found' });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        message: 'Your account has been deactivated. Contact an administrator.'
      });
    }

    // Revoke old tokens issued before a password reset or deactivation
    const tokenVer = typeof decoded.tokenVersion === 'number' ? decoded.tokenVersion : 0;
    const dbVer = typeof user.tokenVersion === 'number' ? user.tokenVersion : 0;
    if (tokenVer !== dbVer) {
      return res.status(401).json({
        message: 'Session expired. Please sign in again.'
      });
    }

    // Compute live effective approval & admin flags
    const actingActive = isActingHodCurrentlyActive(user);
    req.user = user;
    req.user.effectiveCanApprove = Boolean(
      user.canApproveMeetings ||
        user.position?.permissions?.canApproveMeetings ||
        user.position?.permissions?.isHodLevel ||
        actingActive
    );
    req.user.effectiveIsAdmin = Boolean(
      user.isAdmin ||
        user.position?.permissions?.isAdmin ||
        String(user.role || '').toLowerCase() === 'admin'
    );

    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user?.effectiveIsAdmin) {
    return res.status(403).json({ message: 'Administrator access required' });
  }
  return next();
}

module.exports = {
  requireAuth,
  requireAdmin,
  isActingHodCurrentlyActive
};