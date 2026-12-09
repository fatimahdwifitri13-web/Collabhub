import express from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../lib/prisma.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import {
  getInitials,
  isInfluencerRole,
  makeUniqueUsername,
  normalizeRole,
  normalizeUsernameInput,
  sanitizeUser,
} from '../lib/helpers.js';

const router = express.Router();

const VALID_ROLES = ['BRAND', 'INFLUENCER', 'INFLUENCER_INDEPENDENT', 'INFLUENCER_MANAGEMENT', 'AGENCY'];

const AGENCY_SELECT = {
  id: true,
  name: true,
  username: true,
  avatarInitials: true,
  avatarUrl: true,
  city: true,
  category: true,
  bio: true,
  agencyFeeType: true,
  defaultCommissionPct: true,
  agencyFixedFee: true,
};

// Public list of agencies
router.get('/agencies', async (req, res) => {
  try {
    const agencies = await prisma.user.findMany({
      where: { role: 'AGENCY' },
      select: {
        id: true,
        name: true,
        username: true,
        avatarInitials: true,
        avatarUrl: true,
        city: true,
        category: true,
        agencyFeeType: true,
        defaultCommissionPct: true,
        agencyFixedFee: true,
      },
      orderBy: { name: 'asc' },
    });
    res.json({ agencies });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat daftar agency.' });
  }
});

// 00B · Register (Supports BRAND, unified INFLUENCER, and AGENCY with complete profile defaults)
router.post('/register', async (req, res) => {
  try {
    const {
      name,
      agencyName,
      email,
      password,
      username: rawUsername,
      role,
      category = '',
      niche = '',
      city = '',
      bio = '',
      avatarUrl = null,
      agencyId,
    } = req.body;

    const resolvedName = String(name || agencyName || '').trim();
    if (!resolvedName || !email?.trim() || !password || !role) {
      return res.status(400).json({ error: 'Nama, email, kata sandi, dan peran wajib diisi.' });
    }
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Peran yang dipilih tidak valid.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(409).json({ error: 'Email sudah terdaftar. Silakan gunakan email lain atau masuk.' });
    }

    let finalUsername = '';
    if (rawUsername && String(rawUsername).trim()) {
      finalUsername = normalizeUsernameInput(rawUsername);
      if (finalUsername.length < 3) {
        return res.status(400).json({ error: 'Username minimal 3 karakter (huruf, angka, titik, atau garis bawah).' });
      }
      const existingUsername = await prisma.user.findUnique({ where: { username: finalUsername } });
      if (existingUsername) {
        return res.status(409).json({ error: `Username @${finalUsername} sudah digunakan. Pilih username lain.` });
      }
    } else {
      finalUsername = await makeUniqueUsername(resolvedName);
    }

    const canonicalRole = normalizeRole(role);
    let resolvedAgencyId = null;
    let resolvedFeeType = 'PERCENTAGE';
    let resolvedCommission = canonicalRole === 'AGENCY' ? 20 : 0;
    let resolvedFixedFee = 0;

    // Backwards-compatible support if legacy agencyId passed during registration
    if (isInfluencerRole(role) && agencyId) {
      const agency = await prisma.user.findFirst({
        where: { id: Number(agencyId), role: 'AGENCY' },
      });
      if (agency) {
        resolvedAgencyId = agency.id;
        resolvedFeeType = agency.agencyFeeType || 'PERCENTAGE';
        resolvedCommission = agency.defaultCommissionPct || 20;
        resolvedFixedFee = agency.agencyFixedFee || 0;
      }
    }

    const resolvedCategory =
      String(category || niche || '').trim() ||
      (canonicalRole === 'BRAND'
        ? 'Umum'
        : canonicalRole === 'AGENCY'
        ? 'Multi-Niche Talent Management'
        : 'Lifestyle');

    const resolvedBio =
      String(bio || '').trim() ||
      (canonicalRole === 'AGENCY'
        ? `${resolvedName} mengelola kreator dan talent digital untuk kolaborasi bersama berbagai brand di Indonesia.`
        : '');

    const passwordHash = await bcrypt.hash(String(password), 10);
    const avatarInitials = getInitials(resolvedName);
    const cleanAvatarUrl =
      typeof avatarUrl === 'string' && avatarUrl.trim() ? avatarUrl.trim() : null;

    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        role: canonicalRole,
        name: resolvedName,
        username: finalUsername,
        avatarInitials,
        avatarUrl: cleanAvatarUrl,
        bio: resolvedBio,
        category: resolvedCategory,
        city: String(city || '').trim() || 'Jakarta',
        agencyId: resolvedAgencyId,
        agencyFeeType: resolvedFeeType,
        defaultCommissionPct: resolvedCommission,
        agencyFixedFee: resolvedFixedFee,
        isAvailable: true,
      },
      include: {
        agency: { select: AGENCY_SELECT },
        socialAccounts: true,
        portfolioItems: { orderBy: { createdAt: 'desc' } },
        rateCardItems: { orderBy: { price: 'asc' } },
      },
    });

    const token = signToken(user);
    res.status(201).json({
      token,
      user: sanitizeUser(user),
      message: 'Akun berhasil dibuat! Selamat datang di CollabHub.',
    });
  } catch (err) {
    console.error('Register error:', err);
    if (err?.code === 'P2002') {
      return res.status(409).json({ error: 'Email atau username sudah terdaftar pada sistem.' });
    }
    res.status(500).json({ error: 'Gagal mendaftarkan akun. Silakan coba lagi.' });
  }
});

// 00A · Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        agency: { select: AGENCY_SELECT },
        socialAccounts: true,
      },
    });
    if (!user) {
      return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
    }

    const token = signToken(user);
    res.json({
      token,
      user: sanitizeUser(user),
      message: `Selamat datang kembali, ${user.name}!`,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan saat masuk.' });
  }
});

// 00C · Reset Password
router.post('/reset-password', async (req, res) => {
  try {
    const { email, newPassword } = req.body;
    if (!email?.trim() || !newPassword) {
      return res.status(400).json({ error: 'Email dan kata sandi baru wajib diisi.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.status(404).json({ error: 'Email tidak terdaftar pada sistem CollabHub.' });
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });
    res.json({ message: 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Gagal memperbarui kata sandi.' });
  }
});

// Current authenticated user
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        agency: { select: AGENCY_SELECT },
        socialAccounts: true,
        portfolioItems: { orderBy: { createdAt: 'desc' } },
        rateCardItems: { orderBy: { price: 'asc' } },
      },
    });
    if (!user) {
      return res.status(401).json({ error: 'Sesi pengguna tidak ditemukan.' });
    }
    const unreadNotifications = await prisma.notification.count({
      where: { userId: req.user.id, isRead: false },
    });
    res.json({ user: sanitizeUser(user), unreadNotifications });
  } catch (err) {
    console.error('Get /me error:', err);
    res.status(500).json({ error: 'Gagal memuat data pengguna.' });
  }
});

// 00D · Update Account Credentials & Basic Info
router.put('/account', requireAuth, async (req, res) => {
  try {
    const { name, email, username, currentPassword, newPassword } = req.body;
    const data = {};

    if (name?.trim()) {
      data.name = name.trim();
      data.avatarInitials = getInitials(name.trim());
    }

    if (email?.trim() && email.trim().toLowerCase() !== req.user.email) {
      const normalized = email.trim().toLowerCase();
      const exists = await prisma.user.findUnique({ where: { email: normalized } });
      if (exists && exists.id !== req.user.id) {
        return res.status(409).json({ error: 'Email tersebut sudah digunakan oleh akun lain.' });
      }
      data.email = normalized;
    }

    if (username?.trim() && normalizeUsernameInput(username) !== req.user.username) {
      const cleanU = normalizeUsernameInput(username);
      if (cleanU.length < 3) {
        return res.status(400).json({ error: 'Username minimal 3 karakter.' });
      }
      const exists = await prisma.user.findUnique({ where: { username: cleanU } });
      if (exists && exists.id !== req.user.id) {
        return res.status(409).json({ error: 'Username tersebut sudah digunakan.' });
      }
      data.username = cleanU;
    }

    if (newPassword) {
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      }
      if (!currentPassword) {
        return res.status(400).json({ error: 'Masukkan kata sandi saat ini untuk mengubah kata sandi.' });
      }
      const valid = await bcrypt.compare(currentPassword, req.user.passwordHash);
      if (!valid) {
        return res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
      }
      data.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data,
      include: {
        agency: { select: AGENCY_SELECT },
        socialAccounts: true,
      },
    });

    res.json({ user: sanitizeUser(updated), message: 'Pengaturan akun berhasil disimpan.' });
  } catch (err) {
    console.error('Update account error:', err);
    res.status(500).json({ error: 'Gagal menyimpan pengaturan akun.' });
  }
});

router.post('/logout', requireAuth, (req, res) => {
  res.json({ message: 'Anda telah berhasil keluar dari CollabHub.' });
});

export default router;
