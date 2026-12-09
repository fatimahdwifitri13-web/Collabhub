import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma.js';
import { isInfluencerRole, normalizeRole } from '../lib/helpers.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'collabhub-super-secret-jwt-key-2026-id';

export function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: normalizeRole(user.role) },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

async function resolveUserFromToken(token) {
  if (!token) return null;
  const decoded = jwt.verify(token, JWT_SECRET);
  const user = await prisma.user.findUnique({
    where: { id: decoded.id },
    include: {
      agency: {
        select: {
          id: true,
          name: true,
          username: true,
          avatarInitials: true,
          avatarUrl: true,
          city: true,
          category: true,
          bio: true,
          defaultCommissionPct: true,
        },
      },
    },
  });
  if (!user) return null;
  user.role = normalizeRole(user.role);
  return user;
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk kembali.' });
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return res.status(401).json({ error: 'Akun tidak ditemukan. Silakan masuk kembali.' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Sesi Anda telah berakhir. Silakan masuk kembali.' });
  }
}

export async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (token) {
      req.user = await resolveUserFromToken(token);
    }
  } catch {
    req.user = null;
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
    }
    const userRole = normalizeRole(req.user.role);
    const allowed = roles.some((r) => {
      if (r === 'INFLUENCER') return isInfluencerRole(userRole);
      if (r === 'INFLUENCER_INDEPENDENT') return isInfluencerRole(userRole) && !req.user.agencyId;
      if (r === 'INFLUENCER_MANAGEMENT') return isInfluencerRole(userRole) && Boolean(req.user.agencyId);
      return userRole === r;
    });
    if (!allowed) {
      return res.status(403).json({ error: 'Anda tidak memiliki izin untuk mengakses fitur ini.' });
    }
    next();
  };
}
