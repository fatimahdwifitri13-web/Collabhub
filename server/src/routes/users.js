import express from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import {
  INFLUENCER_ROLES,
  canManageUserProfile,
  formatCampaignPricing,
  getInitials,
  isInfluencerRole,
  normalizeSearchQuery,
  sanitizeUser,
} from '../lib/helpers.js';

const router = express.Router();

// Searchable Creator Directory (Unified INFLUENCER role filtered dynamically by agencyId)
router.get('/creators', requireAuth, async (req, res) => {
  try {
    const {
      q = '',
      category = '',
      platform = '',
      minFollowers,
      maxFollowers,
      minEr,
      minPrice,
      maxPrice,
      managementType = 'ALL', // ALL | INDEPENDENT | MANAGEMENT
      onlyIndependentForAgency,
      includeAllForAgencySearch,
    } = req.query;

    const where = {
      role: { in: INFLUENCER_ROLES },
    };

    if (
      includeAllForAgencySearch !== 'true' &&
      (managementType === 'INDEPENDENT' || onlyIndependentForAgency === 'true')
    ) {
      where.agencyId = null;
    } else if (includeAllForAgencySearch !== 'true' && managementType === 'MANAGEMENT') {
      where.agencyId = { not: null };
    }

    const creators = await prisma.user.findMany({
      where,
      include: {
        agency: { select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, city: true, category: true } },
        socialAccounts: true,
        portfolioItems: { orderBy: { createdAt: 'desc' } },
        rateCardItems: { orderBy: { price: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const qLower = normalizeSearchQuery(q);
    const catLower = category.trim().toLowerCase();
    const platLower = platform.trim().toLowerCase();

    const filtered = creators
      .map((c) => {
        const socials = c.socialAccounts || [];
        const rateCards = c.rateCardItems || [];
        const totalFollowers = socials.reduce((acc, s) => acc + (s.followers || 0), 0);
        const avgEr = socials.length
          ? Number((socials.reduce((acc, s) => acc + (s.engagementRate || 0), 0) / socials.length).toFixed(2))
          : 0;
        const minRate = rateCards.length ? Math.min(...rateCards.map((r) => r.price)) : 0;
        const maxRate = rateCards.length ? Math.max(...rateCards.map((r) => r.price)) : 0;
        return {
          ...sanitizeUser(c),
          stats: { totalFollowers, avgEr, minRate, maxRate },
        };
      })
      .filter((c) => {
        if (qLower) {
          const handles = (c.socialAccounts || []).map((s) => (s.handle || '').replace(/^@+/, '')).join(' ');
          const hay = `${c.name || ''} ${c.username || ''} ${c.email || ''} ${c.category || ''} ${c.city || ''} ${c.bio || ''} ${c.agency?.name || ''} ${handles}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        if (catLower && catLower !== 'semua' && !(c.category || '').toLowerCase().includes(catLower)) return false;
        if (platLower && platLower !== 'semua') {
          const hasPlat = (c.socialAccounts || []).some((s) => s.platform.toLowerCase() === platLower);
          if (!hasPlat) return false;
        }
        if (minFollowers && c.stats.totalFollowers < Number(minFollowers)) return false;
        if (maxFollowers && c.stats.totalFollowers > Number(maxFollowers)) return false;
        if (minEr && c.stats.avgEr < Number(minEr)) return false;
        if (minPrice && c.rateCardItems.length && c.stats.maxRate < Number(minPrice)) return false;
        if (maxPrice && c.rateCardItems.length && c.stats.minRate > Number(maxPrice)) return false;
        return true;
      });

    res.json({ creators: filtered });
  } catch (err) {
    console.error('List creators error:', err);
    res.status(500).json({ error: 'Gagal memuat direktori kreator.' });
  }
});

// Public Profile of any user (Brand, Creator, or Agency)
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'ID pengguna tidak valid.' });

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        agency: { select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, city: true, category: true, bio: true, defaultCommissionPct: true } },
        talents: {
          include: {
            socialAccounts: true,
            rateCardItems: { orderBy: { price: 'asc' } },
          },
        },
        socialAccounts: true,
        portfolioItems: { orderBy: { createdAt: 'desc' } },
        rateCardItems: { orderBy: { price: 'asc' } },
      },
    });
    if (!user) return res.status(404).json({ error: 'Profil pengguna tidak ditemukan.' });

    const safe = sanitizeUser(user);

    if (user.role === 'BRAND') {
      const activeCampaigns = await prisma.campaign.findMany({
        where: { brandId: user.id, status: 'OPEN', visibility: 'PUBLIC' },
        orderBy: { createdAt: 'desc' },
      });
      const completedCollabsCount = await prisma.collaboration.count({
        where: { campaign: { brandId: user.id }, status: 'COMPLETED' },
      });
      const totalCampaignsCount = await prisma.campaign.count({ where: { brandId: user.id } });
      safe.brandStats = {
        activeCampaigns: activeCampaigns.map(formatCampaignPricing),
        completedCollabsCount,
        totalCampaignsCount,
      };
    }

    if (isInfluencerRole(user.role)) {
      const totalFollowers = user.socialAccounts.reduce((acc, s) => acc + (s.followers || 0), 0);
      const avgEr = user.socialAccounts.length
        ? Number((user.socialAccounts.reduce((acc, s) => acc + (s.engagementRate || 0), 0) / user.socialAccounts.length).toFixed(2))
        : 0;
      const completedCount = await prisma.collaboration.count({
        where: { influencerId: user.id, status: 'COMPLETED' },
      });
      safe.creatorStats = { totalFollowers, avgEr, completedCount };
    }

    if (user.role === 'AGENCY') {
      const completedAgencyCollabs = await prisma.collaboration.count({
        where: { agencyId: user.id, status: 'COMPLETED' },
      });
      safe.agencyStats = {
        talentCount: user.talents.length,
        completedCollabsCount: completedAgencyCollabs,
      };
    }

    res.json({ user: safe });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ error: 'Gagal memuat profil pengguna.' });
  }
});

// Update profile (self OR managed talent by managing Agency)
router.put('/:userId/profile', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    if (!canManageUserProfile(req.user, target)) {
      return res.status(403).json({ error: 'Anda tidak memiliki izin mengubah profil ini.' });
    }

    const { name, bio, city, category, websiteUrl, isAvailable, avatarInitials, avatarUrl } = req.body;
    const data = {};
    if (name !== undefined && name.trim()) {
      data.name = name.trim();
      data.avatarInitials = avatarInitials?.trim() ? avatarInitials.trim().slice(0, 3).toUpperCase() : getInitials(name.trim());
    } else if (avatarInitials !== undefined && avatarInitials.trim()) {
      data.avatarInitials = avatarInitials.trim().slice(0, 3).toUpperCase();
    }
    if (avatarUrl !== undefined) {
      data.avatarUrl = typeof avatarUrl === 'string' && avatarUrl.trim() ? avatarUrl.trim() : null;
    }
    if (bio !== undefined) data.bio = bio;
    if (city !== undefined) data.city = city;
    if (category !== undefined) data.category = category;
    if (websiteUrl !== undefined) data.websiteUrl = websiteUrl;
    if (isAvailable !== undefined) data.isAvailable = Boolean(isAvailable);

    const updated = await prisma.user.update({
      where: { id: targetId },
      data,
      include: {
        agency: { select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, defaultCommissionPct: true } },
        socialAccounts: true,
        portfolioItems: { orderBy: { createdAt: 'desc' } },
        rateCardItems: { orderBy: { price: 'asc' } },
      },
    });

    res.json({ user: sanitizeUser(updated), message: 'Profil berhasil diperbarui.' });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Gagal memperbarui profil.' });
  }
});

// --- SOCIAL ACCOUNTS CRUD ---
router.post('/:userId/socials', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !canManageUserProfile(req.user, target)) return res.status(403).json({ error: 'Akses ditolak.' });
    const { platform, handle, followers = 0, engagementRate = 0, avgViews = 0 } = req.body;
    if (!platform || !handle?.trim()) return res.status(400).json({ error: 'Platform dan handle wajib diisi.' });
    const social = await prisma.socialAccount.create({
      data: {
        userId: targetId,
        platform,
        handle: handle.trim(),
        followers: Number(followers) || 0,
        engagementRate: Number(engagementRate) || 0,
        avgViews: Number(avgViews) || 0,
      },
    });
    res.status(201).json({ social, message: 'Akun media sosial berhasil ditambahkan.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menambahkan akun media sosial.' });
  }
});

router.put('/:userId/socials/:id', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !canManageUserProfile(req.user, target)) return res.status(403).json({ error: 'Akses ditolak.' });
    const socialId = Number(req.params.id);
    const existing = await prisma.socialAccount.findFirst({ where: { id: socialId, userId: targetId } });
    if (!existing) return res.status(404).json({ error: 'Akun media sosial tidak ditemukan.' });

    const { platform, handle, followers, engagementRate, avgViews } = req.body;
    const social = await prisma.socialAccount.update({
      where: { id: socialId },
      data: {
        platform: platform ?? existing.platform,
        handle: handle !== undefined ? handle.trim() : existing.handle,
        followers: followers !== undefined ? Number(followers) : existing.followers,
        engagementRate: engagementRate !== undefined ? Number(engagementRate) : existing.engagementRate,
        avgViews: avgViews !== undefined ? Number(avgViews) : existing.avgViews,
      },
    });
    res.json({ social, message: 'Akun media sosial diperbarui.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memperbarui akun media sosial.' });
  }
});

router.delete('/:userId/socials/:id', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !canManageUserProfile(req.user, target)) return res.status(403).json({ error: 'Akses ditolak.' });
    const socialId = Number(req.params.id);
    const existing = await prisma.socialAccount.findFirst({ where: { id: socialId, userId: targetId } });
    if (!existing) return res.status(404).json({ error: 'Akun media sosial tidak ditemukan.' });
    await prisma.socialAccount.delete({ where: { id: socialId } });
    res.json({ message: 'Akun media sosial dihapus.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menghapus akun media sosial.' });
  }
});

// --- PORTFOLIO CRUD ---
router.post('/:userId/portfolio', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !canManageUserProfile(req.user, target)) return res.status(403).json({ error: 'Akses ditolak.' });
    const { title, brandName, platform, postUrl = '', thumbnailUrl = '', metricsSummary = '' } = req.body;
    if (!title?.trim() || !brandName?.trim() || !platform) {
      return res.status(400).json({ error: 'Judul, nama brand, dan platform wajib diisi.' });
    }
    const item = await prisma.portfolioItem.create({
      data: {
        userId: targetId,
        title: title.trim(),
        brandName: brandName.trim(),
        platform,
        postUrl: postUrl.trim(),
        thumbnailUrl: thumbnailUrl.trim(),
        metricsSummary: metricsSummary.trim(),
      },
    });
    res.status(201).json({ item, message: 'Portofolio berhasil ditambahkan.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menambahkan portofolio.' });
  }
});

router.put('/:userId/portfolio/:id', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !canManageUserProfile(req.user, target)) return res.status(403).json({ error: 'Akses ditolak.' });
    const itemId = Number(req.params.id);
    const existing = await prisma.portfolioItem.findFirst({ where: { id: itemId, userId: targetId } });
    if (!existing) return res.status(404).json({ error: 'Item portofolio tidak ditemukan.' });

    const { title, brandName, platform, postUrl, thumbnailUrl, metricsSummary } = req.body;
    const item = await prisma.portfolioItem.update({
      where: { id: itemId },
      data: {
        title: title !== undefined ? title.trim() : existing.title,
        brandName: brandName !== undefined ? brandName.trim() : existing.brandName,
        platform: platform ?? existing.platform,
        postUrl: postUrl !== undefined ? postUrl.trim() : existing.postUrl,
        thumbnailUrl: thumbnailUrl !== undefined ? thumbnailUrl.trim() : existing.thumbnailUrl,
        metricsSummary: metricsSummary !== undefined ? metricsSummary.trim() : existing.metricsSummary,
      },
    });
    res.json({ item, message: 'Portofolio berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memperbarui portofolio.' });
  }
});

router.delete('/:userId/portfolio/:id', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !canManageUserProfile(req.user, target)) return res.status(403).json({ error: 'Akses ditolak.' });
    const itemId = Number(req.params.id);
    const existing = await prisma.portfolioItem.findFirst({ where: { id: itemId, userId: targetId } });
    if (!existing) return res.status(404).json({ error: 'Item portofolio tidak ditemukan.' });
    await prisma.portfolioItem.delete({ where: { id: itemId } });
    res.json({ message: 'Portofolio berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menghapus portofolio.' });
  }
});

// --- RATE CARD CRUD ---
router.post('/:userId/rate-cards', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !canManageUserProfile(req.user, target)) return res.status(403).json({ error: 'Akses ditolak.' });
    const { platform, deliverable, price, turnaroundDays = 3, maxRevisions = 2, notes = '' } = req.body;
    if (!platform || !deliverable?.trim() || !price) {
      return res.status(400).json({ error: 'Platform, jenis konten, dan harga wajib diisi.' });
    }
    const item = await prisma.rateCardItem.create({
      data: {
        userId: targetId,
        platform,
        deliverable: deliverable.trim(),
        price: Number(price),
        turnaroundDays: Number(turnaroundDays) || 3,
        maxRevisions: Number(maxRevisions) || 2,
        notes: notes.trim(),
      },
    });
    res.status(201).json({ item, message: 'Paket Rate Card berhasil ditambahkan.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menambahkan Rate Card.' });
  }
});

router.put('/:userId/rate-cards/:id', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !canManageUserProfile(req.user, target)) return res.status(403).json({ error: 'Akses ditolak.' });
    const itemId = Number(req.params.id);
    const existing = await prisma.rateCardItem.findFirst({ where: { id: itemId, userId: targetId } });
    if (!existing) return res.status(404).json({ error: 'Paket Rate Card tidak ditemukan.' });

    const { platform, deliverable, price, turnaroundDays, maxRevisions, notes } = req.body;
    const item = await prisma.rateCardItem.update({
      where: { id: itemId },
      data: {
        platform: platform ?? existing.platform,
        deliverable: deliverable !== undefined ? deliverable.trim() : existing.deliverable,
        price: price !== undefined ? Number(price) : existing.price,
        turnaroundDays: turnaroundDays !== undefined ? Number(turnaroundDays) : existing.turnaroundDays,
        maxRevisions: maxRevisions !== undefined ? Number(maxRevisions) : existing.maxRevisions,
        notes: notes !== undefined ? notes.trim() : existing.notes,
      },
    });
    res.json({ item, message: 'Paket Rate Card berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memperbarui Rate Card.' });
  }
});

router.delete('/:userId/rate-cards/:id', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target || !canManageUserProfile(req.user, target)) return res.status(403).json({ error: 'Akses ditolak.' });
    const itemId = Number(req.params.id);
    const existing = await prisma.rateCardItem.findFirst({ where: { id: itemId, userId: targetId } });
    if (!existing) return res.status(404).json({ error: 'Paket Rate Card tidak ditemukan.' });
    await prisma.rateCardItem.delete({ where: { id: itemId } });
    res.json({ message: 'Paket Rate Card berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menghapus Rate Card.' });
  }
});

export default router;
