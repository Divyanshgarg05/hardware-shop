import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import Admin from '../models/Admin.js';
import requireAuth from '../middleware/auth.js';

export function createAuthRouter({
  AdminModel = Admin,
  authMiddleware = requireAuth,
  secureCookies = process.env.NODE_ENV === 'production',
  getJwtSecret = () => process.env.JWT_SECRET
} = {}) {
  const router = Router();
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: secureCookies,
    maxAge: 24 * 60 * 60 * 1000,
    path: '/'
  };

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many login attempts. Try again later.' }
  });

  router.post('/login', loginLimiter, async (req, res, next) => {
    try {
      const body = req.body ?? {};
      if (Object.keys(body).some((key) => !['email', 'password'].includes(key))) {
        return res.status(400).json({ message: 'Unexpected login field' });
      }
      if (typeof body.email !== 'string' || typeof body.password !== 'string'
        || !body.email.trim() || !body.password) {
        return res.status(400).json({ message: 'Email and password are required' });
      }

      const admin = await AdminModel.findOne({ email: body.email.trim().toLowerCase() });
      const passwordMatches = admin
        ? await bcrypt.compare(body.password, admin.passwordHash)
        : false;
      if (!passwordMatches) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }

      const token = jwt.sign({}, getJwtSecret(), {
        subject: admin.id,
        expiresIn: '1d'
      });
      res.cookie('token', token, cookieOptions);
      res.json({
        message: 'Login successful',
        admin: { id: admin.id, email: admin.email }
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/logout', (req, res) => {
    res.clearCookie('token', {
      httpOnly: cookieOptions.httpOnly,
      sameSite: cookieOptions.sameSite,
      secure: cookieOptions.secure,
      path: cookieOptions.path
    });
    res.json({ message: 'Logged out' });
  });

  router.get('/me', authMiddleware, (req, res) => {
    res.json({ admin: { id: req.admin.id, email: req.admin.email } });
  });

  return router;
}

export default createAuthRouter();
