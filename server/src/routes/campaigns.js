import express from 'express';
import prisma from '../lib/prisma.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import {
  agencyHasPrivateCampaignAccess,
  createNotification,
  formatCampaignPricing,
  formatCollaboration,
  generateInviteToken,
  isInfluencerRole,
  parseCampaignPlatforms,
  sanitizeUser,
} from '../lib/helpers.js';

const router = express.Router();

const ACTIVE_STATUSES = [
  'ACTIVE',
  'CONTENT_SUBMITTED',
  'REVISION_REQUESTED',
  'AWAITING_TARGET_PROOF',
  'TARGET_PROOF_SUBMITTED',
];

// List campaigns (Brand sees own Public+Private; Influencer/Agency sees ONLY OPEN PUBLIC)
router.get('/', requireAuth, async (req, res) => {
  try {
    const { q = '', category = '', platform = '', minBudget, maxBudget, visibility, status } = req.query;

    const where = {};
    if (req.user.role === 'BRAND') {
      where.brandId = req.user.id;
      if (visibility && ['PUBLIC', 'PRIVATE'].includes(visibility)) where.visibility = visibility;
      if (status && ['OPEN', 'CLOSED'].includes(status)) where.status = status;
    } else {
      where.visibility = 'PUBLIC';
      where.status = 'OPEN';
    }

    const campaigns = await prisma.campaign.findMany({
      where,
      include: {
        brand: {
          select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, category: true, city: true, websiteUrl: true },
        },
        collaborations: {
          include: {
            influencer: {
              select: { id: true, name: true, avatarInitials: true, avatarUrl: true, agencyId: true, role: true },
            },
            payouts: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Backfill inviteToken lazily for any legacy campaign without one
    if (req.user.role === 'BRAND') {
      for (const camp of campaigns) {
        if (!camp.inviteToken) {
          const newToken = generateInviteToken();
          await prisma.campaign.update({
            where: { id: camp.id },
            data: { inviteToken: newToken, inviteLinkActive: true },
          });
          camp.inviteToken = newToken;
          camp.inviteLinkActive = true;
        }
      }
    }

    const qLower = q.trim().toLowerCase();
    const catLower = category.trim().toLowerCase();
    const platLower = platform.trim().toLowerCase();

    const filtered = campaigns
      .map(formatCampaignPricing)
      .filter((c) => {
        if (qLower) {
          const hay = `${c.title} ${c.brief} ${c.category} ${c.platform} ${c.brand.name}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        if (catLower && catLower !== 'semua' && !c.category.toLowerCase().includes(catLower)) return false;
        if (platLower && platLower !== 'semua') {
          const normalizedFilter = /^x(\s*\/\s*twitter)?$|^twitter$/i.test(platLower) ? 'x' : platLower;
          const matchesPlatform = (c.platforms || []).some((p) => p.toLowerCase() === normalizedFilter);
          if (!matchesPlatform) return false;
        }
        if (minBudget && c.rewardMax < Number(minBudget)) return false;
        if (maxBudget && c.rewardMin > Number(maxBudget)) return false;
        return true;
      })
      .map((c) => {
        const myCollab = isInfluencerRole(req.user.role)
          ? c.collaborations.find((col) => col.influencerId === req.user.id) || null
          : null;
        const agencyCollabs =
          req.user.role === 'AGENCY'
            ? c.collaborations.filter((col) => col.agencyId === req.user.id || col.influencer.agencyId === req.user.id)
            : [];
        return {
          ...c,
          myCollaboration: myCollab ? formatCollaboration(myCollab) : null,
          agencyCollaborations: agencyCollabs.map(formatCollaboration),
          collaborationCount: c.collaborations.length,
          activeCount: c.collaborations.filter((col) => ACTIVE_STATUSES.includes(col.status)).length,
          needContentReviewCount: c.collaborations.filter((col) => col.status === 'CONTENT_SUBMITTED').length,
          needTargetConfirmCount: c.collaborations.filter((col) => col.status === 'TARGET_PROOF_SUBMITTED').length,
          completedCount: c.collaborations.filter((col) => col.status === 'COMPLETED').length,
        };
      });

    res.json({ campaigns: filtered });
  } catch (err) {
    console.error('List campaigns error:', err);
    res.status(500).json({ error: 'Gagal memuat daftar campaign.' });
  }
});

// Get ANY Campaign (Public or Private) via Invite Token
router.get('/invite/:token', optionalAuth, async (req, res) => {
  try {
    const token = (req.params.token || '').trim();
    if (!token) return res.status(404).json({ error: 'Tautan undangan tidak valid.' });

    const campaign = await prisma.campaign.findFirst({
      where: { inviteToken: token },
      include: {
        brand: {
          select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, bio: true, category: true, city: true, websiteUrl: true },
        },
        collaborations: {
          include: {
            influencer: {
              select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, role: true, agencyId: true },
            },
            agency: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } },
          },
        },
      },
    });

    if (!campaign) {
      return res.status(404).json({ error: 'Tautan undangan campaign tidak ditemukan atau telah diganti.' });
    }
    if (!campaign.inviteLinkActive) {
      return res.status(410).json({ error: 'Tautan undangan campaign ini sedang dinonaktifkan oleh Brand.' });
    }
    if (campaign.status !== 'OPEN') {
      return res.status(410).json({ error: 'Campaign ini sudah ditutup oleh Brand.' });
    }

    const formatted = formatCampaignPricing(campaign);
    const myCollaboration =
      req.user && isInfluencerRole(req.user.role)
        ? campaign.collaborations.find((c) => c.influencerId === req.user.id) || null
        : null;
    const agencyCollaborations =
      req.user && req.user.role === 'AGENCY'
        ? campaign.collaborations.filter((c) => c.agencyId === req.user.id || c.influencer.agencyId === req.user.id)
        : [];

    res.json({
      campaign: {
        ...formatted,
        collaborations: req.user?.role === 'BRAND' && campaign.brandId === req.user.id ? campaign.collaborations.map(formatCollaboration) : undefined,
        myCollaboration: myCollaboration ? formatCollaboration(myCollaboration) : null,
        agencyCollaborations: agencyCollaborations.map(formatCollaboration),
        viaInviteToken: true,
      },
    });
  } catch (err) {
    console.error('Get private invite campaign error:', err);
    res.status(500).json({ error: 'Gagal memuat campaign dari tautan undangan.' });
  }
});

// Feature 6 · Brand Unified Content Center for a Campaign
router.get('/:id/content-hub', requireAuth, requireRole('BRAND'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'ID campaign tidak valid.' });

    const campaign = await prisma.campaign.findFirst({
      where: { id, brandId: req.user.id },
      include: {
        brand: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } },
        collaborations: {
          where: { status: { not: 'REJECTED' } },
          include: {
            campaign: {
              include: { brand: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } } },
            },
            influencer: {
              select: {
                id: true,
                name: true,
                username: true,
                avatarInitials: true,
                avatarUrl: true,
                role: true,
                agencyId: true,
                category: true,
                city: true,
                defaultCommissionPct: true,
                socialAccounts: true,
              },
            },
            agency: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } },
            rateCard: true,
            payouts: true,
          },
          orderBy: { updatedAt: 'desc' },
        },
      },
    });

    if (!campaign) return res.status(404).json({ error: 'Campaign tidak ditemukan.' });

    const collabs = campaign.collaborations.map(formatCollaboration);
    const summary = {
      totalCreators: collabs.length,
      needContentReview: collabs.filter((c) => c.status === 'CONTENT_SUBMITTED').length,
      needTargetConfirm: collabs.filter((c) => c.status === 'TARGET_PROOF_SUBMITTED').length,
      completed: collabs.filter((c) => c.status === 'COMPLETED').length,
    };

    res.json({
      campaign: formatCampaignPricing(campaign),
      summary,
      collaborations: collabs,
    });
  } catch (err) {
    console.error('Content hub error:', err);
    res.status(500).json({ error: 'Gagal memuat pusat konten campaign.' });
  }
});

// Regenerate or Toggle Campaign Invite Token (Available for BOTH Public & Private campaigns)
router.post('/:id/invite-token/regenerate', requireAuth, requireRole('BRAND'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.campaign.findFirst({ where: { id, brandId: req.user.id } });
    if (!existing) return res.status(404).json({ error: 'Campaign tidak ditemukan.' });

    const { regenerate = true, inviteLinkActive } = req.body || {};
    const data = {};
    if (typeof inviteLinkActive === 'boolean') {
      data.inviteLinkActive = inviteLinkActive;
    }
    if (regenerate || !existing.inviteToken) {
      data.inviteToken = generateInviteToken();
      if (typeof inviteLinkActive !== 'boolean') data.inviteLinkActive = true;
    }

    const updated = await prisma.campaign.update({
      where: { id },
      data,
    });

    res.json({
      campaign: formatCampaignPricing(updated),
      message:
        typeof inviteLinkActive === 'boolean' && !regenerate
          ? inviteLinkActive
            ? 'Tautan undangan campaign diaktifkan kembali.'
            : 'Tautan undangan campaign dinonaktifkan.'
          : 'Tautan undangan campaign baru berhasil dibuat! Tautan lama tidak lagi berlaku.',
    });
  } catch (err) {
    console.error('Regenerate invite token error:', err);
    res.status(500).json({ error: 'Gagal memperbarui tautan undangan campaign.' });
  }
});

// Feature 7 · Batch Invite Creators to a Campaign (Private or Public)
router.post('/:id/invitations/batch', requireAuth, requireRole('BRAND'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { influencerIds = [], agreedReward } = req.body;
    if (!Array.isArray(influencerIds) || influencerIds.length === 0) {
      return res.status(400).json({ error: 'Pilih minimal satu kreator untuk diundang.' });
    }

    const campaign = await prisma.campaign.findFirst({ where: { id, brandId: req.user.id } });
    if (!campaign) return res.status(404).json({ error: 'Campaign tidak ditemukan.' });

    const created = [];
    const skipped = [];

    for (const rawId of influencerIds) {
      const inf = await prisma.user.findUnique({
        where: { id: Number(rawId) },
        include: { agency: true },
      });
      if (!inf || !isInfluencerRole(inf.role)) continue;

      const exists = await prisma.collaboration.findUnique({
        where: { campaignId_influencerId: { campaignId: campaign.id, influencerId: inf.id } },
      });
      if (exists) {
        skipped.push(inf.name);
        continue;
      }

      const isManaged = Boolean(inf.agencyId);
      const rewardVal = Number(agreedReward) || campaign.rewardAmount;

      const col = await prisma.collaboration.create({
        data: {
          campaignId: campaign.id,
          influencerId: inf.id,
          agencyId: isManaged ? inf.agencyId : null,
          initiatedBy: 'BRAND_INVITE',
          agreedReward: rewardVal,
          proposedReward: rewardVal,
          pricingDiffStatus: 'MATCH',
          agencyFeeType: isManaged ? inf.agencyFeeType || 'PERCENTAGE' : 'PERCENTAGE',
          agencyCommissionPct: isManaged ? inf.defaultCommissionPct || 0 : 0,
          agencyFixedFee: isManaged ? inf.agencyFixedFee || 0 : 0,
          status: 'PENDING',
          contentStatus: 'EMPTY',
        },
        include: {
          influencer: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true, role: true, agencyId: true } },
        },
      });
      created.push(formatCollaboration(col));

      await createNotification({
        userId: inf.id,
        title: campaign.visibility === 'PRIVATE' ? 'Undangan Eksklusif Campaign Private' : 'Undangan Campaign Baru',
        message: `${req.user.name} mengundang Anda ke campaign "${campaign.title}".`,
        type: 'INVITE',
        targetRoute: '/influencer/monitor?tab=undangan',
      });

      if (isManaged && inf.agencyId) {
        await createNotification({
          userId: inf.agencyId,
          title: 'Undangan Brand untuk Talent',
          message: `${req.user.name} mengundang talent Anda (${inf.name}) ke campaign "${campaign.title}".`,
          type: 'INVITE',
          targetRoute: '/agency/monitor?tab=pending',
        });
      }
    }

    res.status(201).json({
      created,
      skipped,
      message:
        created.length > 0
          ? `Berhasil mengundang ${created.length} talent ke campaign "${campaign.title}"${
              skipped.length > 0 ? ` (${skipped.length} sudah terundang sebelumnya).` : '!'
            }`
          : 'Semua kreator yang dipilih sudah terundang atau terdaftar pada campaign ini.',
    });
  } catch (err) {
    console.error('Batch invite error:', err);
    res.status(500).json({ error: 'Gagal mengirim undangan massal ke kreator.' });
  }
});

// Get campaign detail
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'ID campaign tidak valid.' });

    const campaign = await prisma.campaign.findUnique({
      where: { id },
      include: {
        brand: {
          select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, bio: true, category: true, city: true, websiteUrl: true },
        },
        collaborations: {
          include: {
            influencer: {
              select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, role: true, agencyId: true, category: true },
            },
            agency: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!campaign) return res.status(404).json({ error: 'Campaign tidak ditemukan.' });

    const inviteTokenQuery = (req.query.inviteToken || req.query.token || '').trim();
    const hasValidInviteToken =
      Boolean(inviteTokenQuery) &&
      campaign.visibility === 'PRIVATE' &&
      campaign.inviteToken === inviteTokenQuery &&
      campaign.inviteLinkActive;

    if (campaign.visibility === 'PRIVATE' && req.user.role !== 'BRAND' && !hasValidInviteToken) {
      let allowed = campaign.collaborations.some(
        (col) => col.influencerId === req.user.id || col.agencyId === req.user.id || col.influencer.agencyId === req.user.id
      );
      if (!allowed && req.user.role === 'AGENCY') {
        allowed = await agencyHasPrivateCampaignAccess(req.user.id, campaign, inviteTokenQuery);
      }
      if (!allowed) {
        return res.status(403).json({ error: 'Campaign ini bersifat Private (khusus undangan).' });
      }
    }
    if (req.user.role === 'BRAND' && campaign.brandId !== req.user.id) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke campaign brand lain.' });
    }

    if (req.user.role === 'BRAND' && !campaign.inviteToken) {
      const newToken = generateInviteToken();
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: { inviteToken: newToken, inviteLinkActive: true },
      });
      campaign.inviteToken = newToken;
      campaign.inviteLinkActive = true;
    }

    const myCollaboration = isInfluencerRole(req.user.role)
      ? campaign.collaborations.find((c) => c.influencerId === req.user.id) || null
      : null;

    const agencyCollaborations =
      req.user.role === 'AGENCY'
        ? campaign.collaborations.filter((c) => c.agencyId === req.user.id || c.influencer.agencyId === req.user.id)
        : [];

    const formatted = formatCampaignPricing(campaign);

    res.json({
      campaign: {
        ...formatted,
        collaborations: req.user.role === 'BRAND' ? campaign.collaborations.map(formatCollaboration) : undefined,
        myCollaboration: myCollaboration ? formatCollaboration(myCollaboration) : null,
        agencyCollaborations: agencyCollaborations.map(formatCollaboration),
      },
    });
  } catch (err) {
    console.error('Get campaign error:', err);
    res.status(500).json({ error: 'Gagal memuat detail campaign.' });
  }
});

// Brand · Create Campaign (PUBLIC or PRIVATE, FIXED or RANGED)
router.post('/', requireAuth, requireRole('BRAND'), async (req, res) => {
  try {
    const {
      title,
      brief,
      visibility = 'PUBLIC',
      category,
      platform,
      platforms,
      deliverables,
      minFollowers = 10000,
      minEr = 3.0,
      targetViews = 0,
      targetLikes = 0,
      targetComments = 0,
      targetEr = 0,
      pricingType = 'FIXED',
      rewardAmount,
      reward,
      rewardMin,
      rewardMax,
      allowNegotiateUp = false,
      deadline,
    } = req.body;

    const resolvedPricingType = pricingType === 'RANGED' ? 'RANGED' : 'FIXED';
    let finalReward = Number(rewardAmount ?? reward ?? 0);
    let finalMin = finalReward;
    let finalMax = finalReward;

    if (resolvedPricingType === 'RANGED') {
      finalMin = Number(rewardMin || 0);
      finalMax = Number(rewardMax || 0);
      if (!finalMin || !finalMax || finalMax < finalMin) {
        return res.status(400).json({ error: 'Harga maksimum harus lebih besar atau sama dengan harga minimum.' });
      }
      finalReward = finalMax;
    } else if (!finalReward || finalReward < 100000) {
      return res.status(400).json({ error: 'Nominal reward campaign minimal Rp100.000.' });
    }

    const resolvedPlatforms = parseCampaignPlatforms(
      Array.isArray(platforms) && platforms.length > 0 ? platforms : platform
    );
    if (resolvedPlatforms.length === 0) {
      return res.status(400).json({ error: 'Pilih minimal 1 platform untuk campaign ini.' });
    }

    if (!title?.trim() || !brief?.trim() || !category || !deliverables?.trim() || !deadline) {
      return res.status(400).json({ error: 'Semua kolom utama campaign wajib diisi.' });
    }
    if (!['PUBLIC', 'PRIVATE'].includes(visibility)) {
      return res.status(400).json({ error: 'Visibilitas campaign harus PUBLIC atau PRIVATE.' });
    }

    const parsedTargetViews = Number(targetViews ?? 0);
    const parsedTargetLikes = Number(targetLikes ?? 0);
    const parsedTargetComments = Number(targetComments ?? 0);
    const parsedTargetEr = Number(targetEr ?? 0);

    if (
      [parsedTargetViews, parsedTargetLikes, parsedTargetComments, parsedTargetEr].some(
        (v) => Number.isNaN(v) || v < 0
      )
    ) {
      return res.status(400).json({ error: 'Semua target KPI harus bernilai 0 atau lebih.' });
    }

    const inviteToken = generateInviteToken();

    const campaign = await prisma.campaign.create({
      data: {
        brandId: req.user.id,
        title: title.trim(),
        brief: brief.trim(),
        visibility,
        category,
        platform: resolvedPlatforms.join(' · '),
        deliverables: deliverables.trim(),
        minFollowers: Math.max(0, Number(minFollowers) || 0),
        minEr: Math.max(0, Number(minEr) || 0),
        targetViews: Math.round(parsedTargetViews),
        targetLikes: Math.round(parsedTargetLikes),
        targetComments: Math.round(parsedTargetComments),
        targetEr: parsedTargetEr,
        pricingType: resolvedPricingType,
        rewardAmount: finalReward,
        rewardMin: finalMin,
        rewardMax: finalMax,
        allowNegotiateUp: resolvedPricingType === 'RANGED' ? Boolean(allowNegotiateUp) : false,
        inviteToken,
        inviteLinkActive: true,
        deadline: new Date(deadline),
        status: 'OPEN',
      },
      include: {
        brand: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } },
      },
    });

    res.status(201).json({
      campaign: formatCampaignPricing(campaign),
      message:
        visibility === 'PUBLIC'
          ? 'Campaign Public berhasil diterbitkan! Anda juga dapat membagikan tautan undangan atau mengundang talent langsung.'
          : 'Campaign Private berhasil dibuat! Anda kini dapat mengundang talent atau membagikan tautan khusus.',
    });
  } catch (err) {
    console.error('Create campaign error:', err);
    res.status(500).json({ error: 'Gagal membuat campaign.' });
  }
});

// Brand · Edit & Kelola Campaign
router.put('/:id', requireAuth, requireRole('BRAND'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.campaign.findFirst({ where: { id, brandId: req.user.id } });
    if (!existing) return res.status(404).json({ error: 'Campaign tidak ditemukan.' });

    const {
      title,
      brief,
      visibility,
      category,
      platform,
      platforms,
      deliverables,
      minFollowers,
      minEr,
      targetViews,
      targetLikes,
      targetComments,
      targetEr,
      pricingType,
      rewardAmount,
      reward,
      rewardMin,
      rewardMax,
      allowNegotiateUp,
      inviteLinkActive,
      deadline,
      status,
    } = req.body;

    const nextVisibility =
      visibility && ['PUBLIC', 'PRIVATE'].includes(visibility) ? visibility : existing.visibility;
    const nextPricingType =
      pricingType && ['FIXED', 'RANGED'].includes(pricingType) ? pricingType : existing.pricingType || 'FIXED';

    let nextReward = rewardAmount !== undefined ? Number(rewardAmount) : reward !== undefined ? Number(reward) : existing.rewardAmount;
    let nextMin = rewardMin !== undefined ? Number(rewardMin) : existing.rewardMin ?? nextReward;
    let nextMax = rewardMax !== undefined ? Number(rewardMax) : existing.rewardMax ?? nextReward;

    if (nextPricingType === 'RANGED') {
      if (nextMax < nextMin) {
        return res.status(400).json({ error: 'Harga maksimum harus lebih besar atau sama dengan harga minimum.' });
      }
      nextReward = nextMax;
    } else {
      nextMin = nextReward;
      nextMax = nextReward;
    }

    let nextInviteToken = existing.inviteToken;
    if (!nextInviteToken) {
      nextInviteToken = generateInviteToken();
    }

    const nextTargetViews = targetViews !== undefined ? Number(targetViews) : existing.targetViews;
    const nextTargetLikes = targetLikes !== undefined ? Number(targetLikes) : existing.targetLikes ?? 0;
    const nextTargetComments = targetComments !== undefined ? Number(targetComments) : existing.targetComments ?? 0;
    const nextTargetEr = targetEr !== undefined ? Number(targetEr) : existing.targetEr ?? 0;

    if (
      [nextTargetViews, nextTargetLikes, nextTargetComments, nextTargetEr].some(
        (v) => Number.isNaN(v) || v < 0
      )
    ) {
      return res.status(400).json({ error: 'Semua target KPI harus bernilai 0 atau lebih.' });
    }

    let nextPlatformStr = existing.platform;
    if (platforms !== undefined || platform !== undefined) {
      const parsedNextPlatforms = parseCampaignPlatforms(
        Array.isArray(platforms) ? platforms : platform
      );
      if (parsedNextPlatforms.length === 0) {
        return res.status(400).json({ error: 'Pilih minimal 1 platform untuk campaign ini.' });
      }
      nextPlatformStr = parsedNextPlatforms.join(' · ');
    }

    const updated = await prisma.campaign.update({
      where: { id },
      data: {
        title: title !== undefined ? title.trim() : existing.title,
        brief: brief !== undefined ? brief.trim() : existing.brief,
        visibility: nextVisibility,
        category: category ?? existing.category,
        platform: nextPlatformStr,
        deliverables: deliverables !== undefined ? deliverables.trim() : existing.deliverables,
        minFollowers: minFollowers !== undefined ? Math.max(0, Number(minFollowers)) : existing.minFollowers,
        minEr: minEr !== undefined ? Math.max(0, Number(minEr)) : existing.minEr,
        targetViews: Math.round(nextTargetViews),
        targetLikes: Math.round(nextTargetLikes),
        targetComments: Math.round(nextTargetComments),
        targetEr: nextTargetEr,
        pricingType: nextPricingType,
        rewardAmount: nextReward,
        rewardMin: nextMin,
        rewardMax: nextMax,
        allowNegotiateUp:
          nextPricingType === 'RANGED'
            ? allowNegotiateUp !== undefined
              ? Boolean(allowNegotiateUp)
              : existing.allowNegotiateUp
            : false,
        inviteToken: nextInviteToken,
        inviteLinkActive:
          typeof inviteLinkActive === 'boolean' ? inviteLinkActive : existing.inviteLinkActive,
        deadline: deadline ? new Date(deadline) : existing.deadline,
        status: status && ['OPEN', 'CLOSED'].includes(status) ? status : existing.status,
      },
    });

    res.json({ campaign: formatCampaignPricing(updated), message: 'Campaign berhasil diperbarui.' });
  } catch (err) {
    console.error('Update campaign error:', err);
    res.status(500).json({ error: 'Gagal memperbarui campaign.' });
  }
});

export default router;
