import express from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  INFLUENCER_ROLES,
  calculatePayoutBreakdown,
  createNotification,
  formatFeeDescription,
  generateInviteToken,
  getInitials,
  isInfluencerRole,
  makeUniqueUsername,
  normalizeUsernameInput,
  sanitizeUser,
} from '../lib/helpers.js';

const router = express.Router();

const ACTIVE_COLLAB_STATUSES = [
  'ACTIVE',
  'CONTENT_SUBMITTED',
  'REVISION_REQUESTED',
  'AWAITING_TARGET_PROOF',
  'TARGET_PROOF_SUBMITTED',
];

function parseAgencyFeeInput(body = {}) {
  const feeType = body.agencyFeeType === 'FIXED' ? 'FIXED' : 'PERCENTAGE';
  if (feeType === 'FIXED') {
    const fixedFee = Math.round(Number(body.agencyFixedFee ?? 0));
    if (Number.isNaN(fixedFee) || fixedFee < 0) {
      return { error: 'Nominal fee tetap tidak valid (minimal Rp0).' };
    }
    return { agencyFeeType: 'FIXED', commissionPct: 0, agencyFixedFee: fixedFee };
  }
  const pct = Number(body.commissionRate ?? body.commissionPct ?? 20);
  if (Number.isNaN(pct) || pct < 0 || pct > 60) {
    return { error: 'Persentase komisi harus antara 0% hingga 60%.' };
  }
  return { agencyFeeType: 'PERCENTAGE', commissionPct: pct, agencyFixedFee: 0 };
}

// Agency · Roster Talents (dynamically resolved via agencyId)
router.get('/talents', requireAuth, requireRole('AGENCY'), async (req, res) => {
  try {
    const talents = await prisma.user.findMany({
      where: { agencyId: req.user.id, role: { in: INFLUENCER_ROLES } },
      include: {
        socialAccounts: true,
        portfolioItems: true,
        rateCardItems: { orderBy: { price: 'asc' } },
        influencerCollabs: {
          include: {
            campaign: { select: { id: true, title: true, rewardAmount: true } },
            payouts: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    const formatted = talents.map((t) => {
      const socials = t.socialAccounts || [];
      const collabs = t.influencerCollabs || [];
      const totalFollowers = socials.reduce((acc, s) => acc + (s.followers || 0), 0);
      const avgEr = socials.length
        ? Number((socials.reduce((acc, s) => acc + (s.engagementRate || 0), 0) / socials.length).toFixed(2))
        : 0;
      const activeCount = collabs.filter((c) => ACTIVE_COLLAB_STATUSES.includes(c.status)).length;
      const completedCount = collabs.filter((c) => c.status === 'COMPLETED').length;
      return {
        ...sanitizeUser(t),
        stats: { totalFollowers, avgEr, activeCount, completedCount },
      };
    });

    res.json({ talents: formatted });
  } catch (err) {
    console.error('Agency talents error:', err);
    res.status(500).json({ error: 'Gagal memuat daftar talent agency.' });
  }
});

// Agency · Create / Onboard New Managed Talent directly (supports flexible % or Fixed Rp fee)
async function handleCreateTalent(req, res) {
  try {
    const {
      name,
      username: rawUsername = '',
      email,
      password = 'creator123',
      category = 'Lifestyle',
      city = 'Jakarta',
      bio = '',
      platform = 'Instagram',
      handle = '',
      followers = 0,
      engagementRate = 0,
      avgViews = 0,
    } = req.body;

    if (!name?.trim() || !email?.trim()) {
      return res.status(400).json({ error: 'Nama dan email talent wajib diisi.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Kata sandi talent minimal 6 karakter.' });
    }

    const parsedFee = parseAgencyFeeInput(req.body);
    if (parsedFee.error) {
      return res.status(400).json({ error: parsedFee.error });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (exists) {
      return res.status(409).json({
        error: 'Email tersebut sudah terdaftar. Gunakan fitur Undang Talent untuk kreator yang sudah memiliki akun.',
      });
    }

    let finalUsername = '';
    if (rawUsername && String(rawUsername).trim()) {
      finalUsername = normalizeUsernameInput(rawUsername);
      if (finalUsername.length < 3) {
        return res.status(400).json({ error: 'Username minimal 3 karakter (huruf, angka, titik, atau garis bawah).' });
      }
      const existingUsername = await prisma.user.findUnique({ where: { username: finalUsername } });
      if (existingUsername) {
        return res.status(409).json({ error: `Username @${finalUsername} sudah digunakan oleh akun lain.` });
      }
    } else {
      finalUsername = await makeUniqueUsername(name);
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const avatarInitials = getInitials(name);

    const talent = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        role: 'INFLUENCER',
        name: name.trim(),
        username: finalUsername,
        avatarInitials,
        bio: bio.trim() || `Talent resmi di bawah naungan ${req.user.name}.`,
        city: city.trim() || 'Jakarta',
        category: category.trim() || 'Lifestyle',
        agencyId: req.user.id,
        agencyFeeType: parsedFee.agencyFeeType,
        defaultCommissionPct: parsedFee.commissionPct,
        agencyFixedFee: parsedFee.agencyFixedFee,
        isAvailable: true,
        socialAccounts: handle.trim()
          ? {
              create: {
                platform,
                handle: handle.trim().startsWith('@') ? handle.trim() : `@${handle.trim()}`,
                followers: Number(followers) || 0,
                engagementRate: Number(engagementRate) || 0,
                avgViews: Number(avgViews) || 0,
              },
            }
          : undefined,
      },
      include: { socialAccounts: true, rateCardItems: true, portfolioItems: true },
    });

    const feeLabel = formatFeeDescription(parsedFee);

    await createNotification({
      userId: talent.id,
      title: 'Selamat Bergabung di Management',
      message: `Akun Anda telah didaftarkan oleh ${req.user.name} dengan skema ${feeLabel}.`,
      type: 'AGENCY',
      targetRoute: '/influencer/partnership',
    });

    res.status(201).json({
      talent: sanitizeUser(talent),
      message: `Talent ${talent.name} (@${talent.username}) berhasil ditambahkan ke roster management.`,
    });
  } catch (err) {
    console.error('Create/onboard talent error:', err);
    if (err?.code === 'P2002') {
      return res.status(409).json({ error: 'Email atau username talent sudah terdaftar.' });
    }
    res.status(500).json({ error: 'Gagal menambahkan talent baru.' });
  }
}

// Disabled: Influencer account creation is now exclusively self-service via /register.
// Agency recruits registered creators via POST /api/agency/invites.
function handleDisabledCreateTalent(req, res) {
  return res.status(403).json({
    error: 'Pembuatan akun talent oleh Agency telah dinonaktifkan. Undang kreator yang sudah terdaftar melalui fitur Undang Talent.',
  });
}

router.post('/talents/create', requireAuth, requireRole('AGENCY'), handleDisabledCreateTalent);
router.post('/talents/onboard', requireAuth, requireRole('AGENCY'), handleDisabledCreateTalent);

// Agency · Update Talent Fee Scheme (% OR Fixed Rp — syncs unpaid collaborations immediately!)
router.put('/talents/:talentId/commission', requireAuth, requireRole('AGENCY'), async (req, res) => {
  try {
    const talentId = Number(req.params.talentId);
    const parsedFee = parseAgencyFeeInput(req.body);
    if (parsedFee.error) {
      return res.status(400).json({ error: parsedFee.error });
    }

    const talent = await prisma.user.findFirst({
      where: { id: talentId, agencyId: req.user.id },
    });
    if (!talent) {
      return res.status(404).json({ error: 'Talent tidak ditemukan dalam roster Anda.' });
    }

    const updated = await prisma.user.update({
      where: { id: talentId },
      data: {
        agencyFeeType: parsedFee.agencyFeeType,
        defaultCommissionPct: parsedFee.commissionPct,
        agencyFixedFee: parsedFee.agencyFixedFee,
      },
    });

    const collabs = await prisma.collaboration.findMany({
      where: { influencerId: talentId, agencyId: req.user.id },
      include: { payouts: true },
    });
    const unpaidIds = collabs.filter((c) => c.payouts.length === 0).map((c) => c.id);
    if (unpaidIds.length > 0) {
      await prisma.collaboration.updateMany({
        where: { id: { in: unpaidIds } },
        data: {
          agencyFeeType: parsedFee.agencyFeeType,
          agencyCommissionPct: parsedFee.commissionPct,
          agencyFixedFee: parsedFee.agencyFixedFee,
        },
      });
    }

    const feeLabel = formatFeeDescription(parsedFee);

    await createNotification({
      userId: talentId,
      title: 'Pembaruan Skema Fee Management',
      message: `${req.user.name} memperbarui skema fee management Anda menjadi ${feeLabel}.`,
      type: 'COMMISSION',
      targetRoute: '/influencer/partnership',
    });

    res.json({
      talent: sanitizeUser(updated),
      syncedCollaborations: unpaidIds.length,
      message: `Skema fee ${talent.name} berhasil diperbarui menjadi ${feeLabel} dan langsung tersinkronisasi.`,
    });
  } catch (err) {
    console.error('Update commission error:', err);
    res.status(500).json({ error: 'Gagal memperbarui skema fee talent.' });
  }
});

// Agency · Send Invite to existing Independent Influencer (supports % or Fixed Rp)
router.post('/invites', requireAuth, requireRole('AGENCY'), async (req, res) => {
  try {
    const { influencerId } = req.body;
    const parsedFee = parseAgencyFeeInput(req.body);
    if (parsedFee.error) {
      return res.status(400).json({ error: parsedFee.error });
    }

    const inf = await prisma.user.findUnique({ where: { id: Number(influencerId) } });
    if (!inf || !isInfluencerRole(inf.role)) {
      return res.status(404).json({ error: 'Kreator tidak ditemukan.' });
    }
    if (inf.agencyId === req.user.id) {
      return res.status(400).json({ error: 'Kreator ini sudah berada di bawah manajemen Anda.' });
    }
    if (inf.agencyId) {
      return res.status(400).json({ error: 'Kreator ini sudah tergabung dengan agency lain.' });
    }

    const existingPending = await prisma.agencyInvite.findFirst({
      where: { agencyId: req.user.id, influencerId: inf.id, status: 'PENDING' },
    });
    if (existingPending) {
      return res.status(400).json({ error: 'Undangan kemitraan yang masih menunggu sudah dikirim ke kreator ini.' });
    }

    const invite = await prisma.agencyInvite.create({
      data: {
        agencyId: req.user.id,
        influencerId: inf.id,
        agencyFeeType: parsedFee.agencyFeeType,
        commissionPct: parsedFee.commissionPct,
        agencyFixedFee: parsedFee.agencyFixedFee,
        status: 'PENDING',
      },
      include: {
        influencer: { select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, category: true } },
        agency: { select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true } },
      },
    });

    const feeLabel = formatFeeDescription(parsedFee);

    await createNotification({
      userId: inf.id,
      title: 'Undangan Bergabung Management',
      message: `${req.user.name} mengundang Anda bergabung dengan skema ${feeLabel}.`,
      type: 'AGENCY_INVITE',
      targetRoute: '/influencer/partnership',
    });

    res.status(201).json({
      invite,
      message: `Undangan kemitraan (${feeLabel}) berhasil dikirim ke ${inf.name}.`,
    });
  } catch (err) {
    console.error('Send agency invite error:', err);
    res.status(500).json({ error: 'Gagal mengirim undangan kemitraan.' });
  }
});

// List Agency Invites
router.get('/invites', requireAuth, async (req, res) => {
  try {
    if (req.user.role === 'AGENCY') {
      const invites = await prisma.agencyInvite.findMany({
        where: { agencyId: req.user.id },
        include: {
          influencer: {
            select: {
              id: true,
              name: true,
              username: true,
              avatarInitials: true,
              avatarUrl: true,
              category: true,
              city: true,
              socialAccounts: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
      return res.json({ invites });
    }

    const invites = await prisma.agencyInvite.findMany({
      where: { influencerId: req.user.id },
      include: {
        agency: {
          select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, category: true, city: true, bio: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ invites });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat data undangan kemitraan.' });
  }
});

// Influencer · Respond to Agency Invite (ACCEPT | REJECT)
router.post('/invites/:id/respond', requireAuth, requireRole('INFLUENCER'), async (req, res) => {
  try {
    const inviteId = Number(req.params.id);
    const { action } = req.body;
    if (!['ACCEPT', 'REJECT'].includes(action)) {
      return res.status(400).json({ error: 'Aksi harus ACCEPT atau REJECT.' });
    }

    const invite = await prisma.agencyInvite.findFirst({
      where: { id: inviteId, influencerId: req.user.id, status: 'PENDING' },
      include: { agency: true },
    });
    if (!invite) {
      return res.status(404).json({ error: 'Undangan kemitraan tidak ditemukan atau sudah diproses.' });
    }

    const feeLabel = formatFeeDescription({
      agencyFeeType: invite.agencyFeeType,
      commissionPct: invite.commissionPct,
      agencyFixedFee: invite.agencyFixedFee,
    });

    if (action === 'ACCEPT') {
      await prisma.$transaction([
        prisma.agencyInvite.update({
          where: { id: inviteId },
          data: { status: 'ACCEPTED' },
        }),
        prisma.user.update({
          where: { id: req.user.id },
          data: {
            role: 'INFLUENCER',
            agencyId: invite.agencyId,
            agencyFeeType: invite.agencyFeeType || 'PERCENTAGE',
            defaultCommissionPct: invite.commissionPct || 0,
            agencyFixedFee: invite.agencyFixedFee || 0,
          },
        }),
      ]);

      await createNotification({
        userId: invite.agencyId,
        title: 'Undangan Talent Diterima',
        message: `${req.user.name} menerima undangan bergabung ke ${invite.agency.name} (${feeLabel}).`,
        type: 'AGENCY_INVITE',
        targetRoute: '/agency/monitor?tab=roster',
      });

      return res.json({ message: `Selamat! Anda sekarang resmi bergabung bersama ${invite.agency.name}.` });
    } else {
      await prisma.agencyInvite.update({
        where: { id: inviteId },
        data: { status: 'REJECTED' },
      });

      await createNotification({
        userId: invite.agencyId,
        title: 'Undangan Talent Ditolak',
        message: `${req.user.name} menolak undangan bergabung dengan management Anda.`,
        type: 'AGENCY_INVITE',
        targetRoute: '/agency/monitor?tab=roster',
      });

      return res.json({ message: 'Undangan kemitraan telah ditolak.' });
    }
  } catch (err) {
    console.error('Respond agency invite error:', err);
    res.status(500).json({ error: 'Gagal memproses undangan kemitraan.' });
  }
});

// Influencer · Leave Management (sets agencyId=null, preserves existing collaboration agreements!)
export async function handleLeaveManagement(req, res) {
  try {
    if (!isInfluencerRole(req.user.role)) {
      return res.status(403).json({ error: 'Hanya akun Influencer yang dapat menggunakan fitur ini.' });
    }
    if (!req.user.agencyId) {
      return res.status(400).json({ error: 'Akun Anda saat ini sudah berstatus Independent.' });
    }

    const oldAgencyId = req.user.agencyId;
    const oldAgencyName = req.user.agency?.name || 'Agency Management';

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        role: 'INFLUENCER',
        agencyId: null,
        agencyFeeType: 'PERCENTAGE',
        defaultCommissionPct: 0,
        agencyFixedFee: 0,
      },
      include: {
        agency: {
          select: {
            id: true,
            name: true,
            username: true,
            avatarInitials: true,
            avatarUrl: true,
            agencyFeeType: true,
            defaultCommissionPct: true,
            agencyFixedFee: true,
          },
        },
        socialAccounts: true,
        portfolioItems: { orderBy: { createdAt: 'desc' } },
        rateCardItems: { orderBy: { price: 'asc' } },
      },
    });

    await createNotification({
      userId: oldAgencyId,
      title: 'Talent Keluar dari Management',
      message: `${req.user.name} telah keluar dari ${oldAgencyName} dan kembali menjadi Influencer Independent. Kolaborasi berjalan/selesai tetap mengikuti kesepakatan fee sebelumnya.`,
      type: 'AGENCY_LEAVE',
      targetRoute: '/agency/monitor?tab=roster',
    });

    res.json({
      user: sanitizeUser(updated),
      message: `Anda telah keluar dari ${oldAgencyName} dan kembali berstatus Influencer Independent.`,
    });
  } catch (err) {
    console.error('Leave management error:', err);
    res.status(500).json({ error: 'Gagal memproses keluar dari management.' });
  }
}

router.post('/leave', requireAuth, requireRole('INFLUENCER'), handleLeaveManagement);

// Influencer Management · Send Campaign Coordination / Recommendation Request to Managing Agency
router.post('/coordinate', requireAuth, requireRole('INFLUENCER_MANAGEMENT'), async (req, res) => {
  try {
    const { campaignId, inviteToken: rawInviteToken = '', note = '' } = req.body;
    if (!req.user.agencyId) {
      return res.status(400).json({
        error: 'Akun Anda belum terhubung dengan Agency Management. Terima undangan agency terlebih dahulu di halaman Kemitraan.',
      });
    }
    const campaign = await prisma.campaign.findFirst({
      where: { id: Number(campaignId), status: 'OPEN' },
      include: { brand: { select: { name: true } } },
    });
    if (!campaign) {
      return res.status(404).json({ error: 'Campaign tidak ditemukan atau sudah ditutup.' });
    }

    const existingCollab = await prisma.collaboration.findUnique({
      where: { campaignId_influencerId: { campaignId: campaign.id, influencerId: req.user.id } },
    });
    if (existingCollab) {
      return res.status(409).json({ error: 'Anda sudah terdaftar atau sedang diajukan pada campaign ini.' });
    }

    let effectiveInviteToken = String(rawInviteToken || campaign.inviteToken || '').trim();
    if (campaign.visibility === 'PRIVATE' && !effectiveInviteToken) {
      effectiveInviteToken = generateInviteToken();
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: { inviteToken: effectiveInviteToken, inviteLinkActive: true },
      });
    }

    const isPrivate = campaign.visibility === 'PRIVATE';
    const targetRoute =
      isPrivate && effectiveInviteToken
        ? `/campaigns/invite/${effectiveInviteToken}?requestTalentId=${req.user.id}`
        : `/campaigns/${campaign.id}?requestTalentId=${req.user.id}`;

    const cleanNote = String(note || '').trim();
    const privateTag = isPrivate ? '[Campaign Private] ' : '';
    const linkSuffix = isPrivate && effectiveInviteToken ? ` Tautan: /campaigns/invite/${effectiveInviteToken}` : '';

    await createNotification({
      userId: req.user.agencyId,
      title: isPrivate
        ? 'Permintaan Rekomendasi [Campaign Private]'
        : 'Permintaan Rekomendasi Campaign dari Talent',
      message: `${privateTag}${req.user.name} meminta diajukan ke campaign "${campaign.title}" (${campaign.brand.name}).${
        cleanNote ? ` Catatan: "${cleanNote}".` : ''
      }${linkSuffix}`,
      type: 'COORDINATION',
      targetRoute,
    });

    res.status(201).json({
      targetRoute,
      inviteToken: isPrivate ? effectiveInviteToken : undefined,
      message: `Permintaan rekomendasi berhasil dikirim ke ${req.user.agency?.name || 'Agency Management'}!`,
    });
  } catch (err) {
    console.error('Coordinate agency error:', err);
    res.status(500).json({ error: 'Gagal mengirim permintaan koordinasi ke management.' });
  }
});

// Agency · Financial & Commission Report (ONLY COMPLETED collaborations unlock commission claims!)
router.get('/financials', requireAuth, requireRole('AGENCY'), async (req, res) => {
  try {
    const completedCollabs = await prisma.collaboration.findMany({
      where: {
        agencyId: req.user.id,
        status: 'COMPLETED',
      },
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
            agencyFeeType: true,
            defaultCommissionPct: true,
            agencyFixedFee: true,
          },
        },
        payouts: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    let totalCommissionEarned = 0;
    let totalClaimed = 0;
    let totalReadyToClaim = 0;

    const items = completedCollabs.map((c) => {
      const agencyPayout = c.payouts.find((p) => p.recipientType === 'AGENCY');
      const stillInThisAgency = c.influencer.agencyId === req.user.id;

      const effectiveFeeType = agencyPayout
        ? agencyPayout.agencyFeeType || 'PERCENTAGE'
        : stillInThisAgency
        ? c.influencer.agencyFeeType || 'PERCENTAGE'
        : c.agencyFeeType || 'PERCENTAGE';

      const effectivePct = agencyPayout
        ? agencyPayout.agencyCommissionPct
        : stillInThisAgency
        ? c.influencer.defaultCommissionPct
        : c.agencyCommissionPct;

      const effectiveFixed = agencyPayout
        ? agencyPayout.agencyFixedFee || 0
        : stillInThisAgency
        ? c.influencer.agencyFixedFee || 0
        : c.agencyFixedFee || 0;

      const breakdown = calculatePayoutBreakdown({
        agreedReward: c.agreedReward,
        isManaged: true,
        agencyFeeType: effectiveFeeType,
        commissionPct: effectivePct,
        agencyFixedFee: effectiveFixed,
        recipientType: 'AGENCY',
      });

      const earnedAmount = agencyPayout ? agencyPayout.netAmount : breakdown.agencyCommissionAmount;

      totalCommissionEarned += earnedAmount;
      if (agencyPayout) {
        totalClaimed += agencyPayout.netAmount;
      } else {
        totalReadyToClaim += breakdown.agencyCommissionAmount;
      }

      return {
        collaborationId: c.id,
        campaignTitle: c.campaign.title,
        brandName: c.campaign.brand.name,
        talent: sanitizeUser(c.influencer),
        agreedReward: c.agreedReward,
        netAfterPlatformFee: breakdown.netAfterPlatformFee,
        agencyFeeType: effectiveFeeType,
        commissionPct: effectivePct,
        agencyFixedFee: effectiveFixed,
        feeCapped: breakdown.feeCapped,
        commissionAmount: earnedAmount,
        payout: agencyPayout || null,
        completedAt: c.updatedAt,
      };
    });

    res.json({
      summary: {
        totalCompletedJobs: items.length,
        totalCommissionEarned,
        totalClaimed,
        totalReadyToClaim,
      },
      items,
    });
  } catch (err) {
    console.error('Agency financials error:', err);
    res.status(500).json({ error: 'Gagal memuat laporan komisi dan keuangan.' });
  }
});

export default router;
