import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';

export function createRequireAuth({
  AdminModel = Admin,
  getJwtSecret = () => process.env.JWT_SECRET
} = {}) {
  return async function requireAuth(req, res, next) {
    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    try {
      const payload = jwt.verify(token, getJwtSecret());
      if (typeof payload !== 'object' || typeof payload.sub !== 'string') {
        return res.status(401).json({ message: 'Invalid or expired token' });
      }

      const admin = await AdminModel.findById(payload.sub).select('_id email');
      if (!admin) {
        return res.status(401).json({ message: 'Invalid or expired token' });
      }

      req.admin = admin;
      next();
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
        return res.status(401).json({ message: 'Invalid or expired token' });
      }
      next(error);
    }
  };
}

export default createRequireAuth();
