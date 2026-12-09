import express from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  agencyHasPrivateCampaignAccess,
  createNotification,
  formatCollaboration,
  isInfluencerRole,
} from '../lib/helpers.js';

const router = express.Router();

const COLLAB_INCLUDE = {
  campaign: {
    include: {
      brand: {
        select: { id: true, name: true, username: true, avatarInitials: true, avatarUrl: true, category: true, city: true },
      },
    },
  },
  influencer: {
    select: {
      id: true,
      name: true,
      username: true,
      avatarInitials: true,
      avatarUrl: true,
      role: true,
      category: true,
      city: true,
      agencyId: true,
      agencyFeeType: true,
      defaultCommissionPct: true,
      agencyFixedFee: true,
      socialAccounts: true,
    },
  },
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
  rateCard: true,
  payouts: true,
};

const ALL_STATUSES = [
  'PENDING',
  'ACTIVE',
  'CONTENT_SUBMITTED',
  'REVISION_REQUESTED',
  'AWAITING_TARGET_PROOF',
  'TARGET_PROOF_SUBMITTED',
  'COMPLETED',
  'REJECTED',
];

const IN_PROGRESS_STATUSES = [
  'ACTIVE',
  'CONTENT_SUBMITTED',
  'REVISION_REQUESTED',
  'AWAITING_TARGET_PROOF',
  'TARGET_PROOF_SUBMITTED',
];

function canAccessCollab(user, collab) {
  if (!user || !collab) return false;
  if (user.role === 'BRAND' && collab.campaign.brandId === user.id) return true;
  if (isInfluencerRole(user.role) && collab.influencerId === user.id) return true;
  if (user.role === 'AGENCY' && (collab.agencyId === user.id || collab.influencer.agencyId === user.id)) return true;
  return false;
}

// List collaborations scoped to logged-in user
router.get('/', requireAuth, async (req, res) => {
  try {
    const { status } = req.query;
    const where = {};

    if (req.user.role === 'BRAND') {
      where.campaign = { brandId: req.user.id };
    } else if (req.user.role === 'AGENCY') {
      where.OR = [{ agencyId: req.user.id }, { influencer: { agencyId: req.user.id } }];
    } else {
      where.influencerId = req.user.id;
    }

    if (status && ALL_STATUSES.includes(status)) {
      where.status = status;
    }

    const collaborations = await prisma.collaboration.findMany({
      where,
      include: COLLAB_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });

    res.json({ collaborations: collaborations.map(formatCollaboration) });
  } catch (err) {
    console.error('List collaborations error:', err);
    res.status(500).json({ error: 'Gagal memuat data kolaborasi.' });
  }
});

// Single collaboration detail
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'ID kolaborasi tidak valid.' });

    const collab = await prisma.collaboration.findUnique({
      where: { id },
      include: COLLAB_INCLUDE,
    });
    if (!collab) return res.status(404).json({ error: 'Data kolaborasi tidak ditemukan.' });
    if (!canAccessCollab(req.user, collab)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke kolaborasi ini.' });
    }

    let campaignCollaborations = [];
    if (req.user.role === 'BRAND') {
      const sibs = await prisma.collaboration.findMany({
        where: { campaignId: collab.campaignId, status: { in: [...IN_PROGRESS_STATUSES, 'COMPLETED'] } },
        include: {
          influencer: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true, role: true, agencyId: true } },
          agency: { select: { id: true, name: true } },
        },
      });
      campaignCollaborations = sibs.map(formatCollaboration);
    }

    res.json({ collaboration: formatCollaboration(collab), campaignCollaborations });
  } catch (err) {
    console.error('Get collaboration error:', err);
    res.status(500).json({ error: 'Gagal memuat detail kolaborasi.' });
  }
});

// Brand · Undang Kreator
router.post('/invite', requireAuth, requireRole('BRAND'), async (req, res) => {
  try {
    const { campaignId, influencerId, rateCardId, agreedReward } = req.body;
    const campaign = await prisma.campaign.findFirst({
      where: { id: Number(campaignId), brandId: req.user.id },
    });
    if (!campaign) return res.status(404).json({ error: 'Campaign tidak ditemukan.' });

    const influencer = await prisma.user.findUnique({
      where: { id: Number(influencerId) },
      include: { agency: true },
    });
    if (!influencer || !isInfluencerRole(influencer.role)) {
      return res.status(404).json({ error: 'Kreator tidak ditemukan.' });
    }

    const exists = await prisma.collaboration.findUnique({
      where: { campaignId_influencerId: { campaignId: campaign.id, influencerId: influencer.id } },
    });
    if (exists) {
      return res.status(409).json({ error: 'Kreator ini sudah terdaftar atau diundang pada campaign tersebut.' });
    }

    let finalReward = Number(agreedReward) || campaign.rewardAmount;
    let resolvedRateCardId = null;
    if (rateCardId) {
      const rc = await prisma.rateCardItem.findFirst({
        where: { id: Number(rateCardId), userId: influencer.id },
      });
      if (rc) {
        resolvedRateCardId = rc.id;
        finalReward = agreedReward ? Number(agreedReward) : rc.price;
      }
    }

    const isManaged = Boolean(influencer.agencyId);

    const collab = await prisma.collaboration.create({
      data: {
        campaignId: campaign.id,
        influencerId: influencer.id,
        agencyId: isManaged ? influencer.agencyId : null,
        initiatedBy: 'BRAND_INVITE',
        rateCardId: resolvedRateCardId,
        agreedReward: finalReward,
        proposedReward: finalReward,
        pricingDiffStatus: 'MATCH',
        agencyFeeType: isManaged ? influencer.agencyFeeType || 'PERCENTAGE' : 'PERCENTAGE',
        agencyCommissionPct: isManaged ? influencer.defaultCommissionPct || 0 : 0,
        agencyFixedFee: isManaged ? influencer.agencyFixedFee || 0 : 0,
        status: 'PENDING',
        contentStatus: 'EMPTY',
      },
      include: COLLAB_INCLUDE,
    });

    await createNotification({
      userId: influencer.id,
      title: 'Undangan Campaign Baru',
      message: `${req.user.name} mengundang Anda untuk berkolaborasi di campaign "${campaign.title}".`,
      type: 'INVITE',
      targetRoute: '/influencer/monitor?tab=undangan',
    });

    if (isManaged && influencer.agencyId) {
      await createNotification({
        userId: influencer.agencyId,
        title: 'Undangan Brand untuk Talent',
        message: `${req.user.name} mengundang talent Anda (${influencer.name}) ke campaign "${campaign.title}".`,
        type: 'INVITE',
        targetRoute: '/agency/monitor?tab=pending',
      });
    }

    res.status(201).json({
      collaboration: formatCollaboration(collab),
      message: `Undangan campaign berhasil dikirim ke ${influencer.name}!`,
    });
  } catch (err) {
    console.error('Invite creator error:', err);
    res.status(500).json({ error: 'Gagal mengirim undangan ke kreator.' });
  }
});

// Influencer Independent · Ajukan Kerja Sama (Supports Rate Card negotiation & Private inviteToken!)
router.post('/apply', requireAuth, requireRole('INFLUENCER_INDEPENDENT'), async (req, res) => {
  try {
    const {
      campaignId,
      rateCardId,
      selectedRateCardId,
      proposedReward,
      pricingDiffStatus,
      negotiationNote = '',
      inviteToken = '',
    } = req.body;

    const campaign = await prisma.campaign.findFirst({
      where: { id: Number(campaignId), status: 'OPEN' },
    });
    if (!campaign) return res.status(404).json({ error: 'Campaign tidak ditemukan atau sudah ditutup.' });

    if (campaign.visibility === 'PRIVATE') {
      const validToken =
        Boolean(inviteToken) &&
        campaign.inviteToken === inviteToken.trim() &&
        campaign.inviteLinkActive;
      if (!validToken) {
        return res.status(403).json({ error: 'Campaign ini bersifat Private. Diperlukan tautan undangan aktif dari Brand.' });
      }
    }

    const exists = await prisma.collaboration.findUnique({
      where: { campaignId_influencerId: { campaignId: campaign.id, influencerId: req.user.id } },
    });
    if (exists) {
      return res.status(409).json({ error: 'Anda sudah mengajukan atau tergabung pada campaign ini.' });
    }

    const rcId = selectedRateCardId || rateCardId || null;
    let resolvedRateCardId = null;
    if (rcId) {
      const rc = await prisma.rateCardItem.findFirst({
        where: { id: Number(rcId), userId: req.user.id },
      });
      if (rc) resolvedRateCardId = rc.id;
    }

    const baseMin = campaign.pricingType === 'RANGED' ? (campaign.rewardMin ?? campaign.rewardAmount) : campaign.rewardAmount;
    const baseMax = campaign.pricingType === 'RANGED' ? (campaign.rewardMax ?? campaign.rewardAmount) : campaign.rewardAmount;

    let finalProposed = proposedReward ? Number(proposedReward) : campaign.rewardAmount;
    if (Number.isNaN(finalProposed) || finalProposed < 50000) finalProposed = campaign.rewardAmount;

    // Enforce campaign pricing ceiling if not negotiable up
    if (campaign.pricingType === 'FIXED' && finalProposed > campaign.rewardAmount) {
      finalProposed = campaign.rewardAmount;
    } else if (campaign.pricingType === 'RANGED' && !campaign.allowNegotiateUp && finalProposed > baseMax) {
      finalProposed = baseMax;
    }

    let computedDiff = pricingDiffStatus;
    if (!['MATCH', 'HIGHER', 'LOWER'].includes(computedDiff)) {
      if (finalProposed > baseMax) computedDiff = 'HIGHER';
      else if (finalProposed < baseMin) computedDiff = 'LOWER';
      else computedDiff = 'MATCH';
    }

    const collab = await prisma.collaboration.create({
      data: {
        campaignId: campaign.id,
        influencerId: req.user.id,
        agencyId: null,
        initiatedBy: 'INFLUENCER_APPLY',
        rateCardId: resolvedRateCardId,
        agreedReward: finalProposed,
        proposedReward: finalProposed,
        pricingDiffStatus: computedDiff,
        negotiationNote: String(negotiationNote || '').trim(),
        agencyCommissionPct: 0,
        status: 'PENDING',
        contentStatus: 'EMPTY',
      },
      include: COLLAB_INCLUDE,
    });

    await createNotification({
      userId: campaign.brandId,
      title: computedDiff === 'HIGHER' ? 'Pengajuan Kreator dengan Penawaran Harga' : 'Pengajuan Kreator Baru',
      message: `${req.user.name} mengajukan diri untuk campaign "${campaign.title}" (Rp${finalProposed.toLocaleString('id-ID')}).`,
      type: 'APPLICATION',
      targetRoute: '/brand/monitor?tab=pending',
    });

    res.status(201).json({
      collaboration: formatCollaboration(collab),
      message: `Pengajuan kerja sama untuk "${campaign.title}" berhasil dikirim!`,
    });
  } catch (err) {
    console.error('Apply campaign error:', err);
    res.status(500).json({ error: 'Gagal mengajukan kerja sama.' });
  }
});

// Agency · Ajukan / Rekomendasikan Talent(s) (Supports Public & Private inviteToken!)
router.post('/recommend', requireAuth, requireRole('AGENCY'), async (req, res) => {
  try {
    const { campaignId, talentIds = [], inviteToken = '' } = req.body;
    if (!Array.isArray(talentIds) || talentIds.length === 0) {
      return res.status(400).json({ error: 'Pilih minimal satu talent untuk direkomendasikan.' });
    }

    const campaign = await prisma.campaign.findFirst({
      where: { id: Number(campaignId), status: 'OPEN' },
    });
    if (!campaign) return res.status(404).json({ error: 'Campaign tidak ditemukan atau sudah ditutup.' });

    if (campaign.visibility === 'PRIVATE') {
      const hasAccess = await agencyHasPrivateCampaignAccess(req.user.id, campaign, inviteToken);
      if (!hasAccess) {
        return res.status(403).json({ error: 'Campaign ini bersifat Private. Diperlukan tautan undangan aktif.' });
      }
    }

    const created = [];
    const skipped = [];

    for (const rawId of talentIds) {
      const talent = await prisma.user.findFirst({
        where: { id: Number(rawId), agencyId: req.user.id },
      });
      if (!talent || !isInfluencerRole(talent.role)) continue;

      const exists = await prisma.collaboration.findUnique({
        where: { campaignId_influencerId: { campaignId: campaign.id, influencerId: talent.id } },
      });
      if (exists) {
        skipped.push(talent.name);
        continue;
      }

      const col = await prisma.collaboration.create({
        data: {
          campaignId: campaign.id,
          influencerId: talent.id,
          agencyId: req.user.id,
          initiatedBy: 'AGENCY_RECOMMEND',
          agreedReward: campaign.rewardAmount,
          proposedReward: campaign.rewardAmount,
          pricingDiffStatus: 'MATCH',
          agencyFeeType: talent.agencyFeeType || 'PERCENTAGE',
          agencyCommissionPct: talent.defaultCommissionPct || 0,
          agencyFixedFee: talent.agencyFixedFee || 0,
          status: 'PENDING',
          contentStatus: 'EMPTY',
        },
        include: COLLAB_INCLUDE,
      });
      created.push(formatCollaboration(col));

      await createNotification({
        userId: talent.id,
        title: 'Direkomendasikan oleh Management',
        message: `${req.user.name} merekomendasikan Anda untuk campaign "${campaign.title}".`,
        type: 'APPLICATION',
        targetRoute: '/influencer/monitor?tab=pengajuan',
      });
    }

    if (created.length === 0) {
      return res.status(409).json({
        error: skipped.length
          ? `Semua talent terpilih (${skipped.join(', ')}) sudah terdaftar pada campaign ini.`
          : 'Tidak ada talent valid yang dapat direkomendasikan.',
      });
    }

    await createNotification({
      userId: campaign.brandId,
      title: 'Rekomendasi Talent dari Agency',
      message: `${req.user.name} merekomendasikan ${created.length} talent untuk campaign "${campaign.title}".`,
      type: 'APPLICATION',
      targetRoute: '/brand/monitor?tab=pending',
    });

    res.status(201).json({
      collaborations: created,
      skipped,
      message: `${created.length} talent berhasil direkomendasikan ke campaign "${campaign.title}".`,
    });
  } catch (err) {
    console.error('Recommend talent error:', err);
    res.status(500).json({ error: 'Gagal merekomendasikan talent.' });
  }
});

// Accept / Reject Pending Collaboration (Locks proposedReward into agreedReward upon ACCEPT!)
router.post('/:id/respond', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { action } = req.body;
    if (!['ACCEPT', 'REJECT'].includes(action)) {
      return res.status(400).json({ error: 'Aksi harus ACCEPT atau REJECT.' });
    }

    const collab = await prisma.collaboration.findUnique({ where: { id }, include: COLLAB_INCLUDE });
    if (!collab) return res.status(404).json({ error: 'Kolaborasi tidak ditemukan.' });
    if (collab.status !== 'PENDING') {
      return res.status(400).json({ error: 'Kolaborasi ini sudah tidak berstatus Pending.' });
    }

    if (collab.initiatedBy === 'BRAND_INVITE') {
      const isTargetInfluencer = req.user.id === collab.influencerId;
      const isManagingAgency = req.user.role === 'AGENCY' && collab.agencyId === req.user.id;
      if (!isTargetInfluencer && !isManagingAgency) {
        return res.status(403).json({ error: 'Hanya kreator atau agency terkait yang dapat merespons undangan ini.' });
      }
    } else {
      if (req.user.role !== 'BRAND' || collab.campaign.brandId !== req.user.id) {
        return res.status(403).json({ error: 'Hanya Brand pemilik campaign yang dapat menerima/menolak pengajuan ini.' });
      }
    }

    const newStatus = action === 'ACCEPT' ? 'ACTIVE' : 'REJECTED';
    const lockedReward = collab.proposedReward ?? collab.agreedReward;

    const updated = await prisma.collaboration.update({
      where: { id },
      data: {
        status: newStatus,
        contentStatus: 'EMPTY',
        agreedReward: lockedReward,
      },
      include: COLLAB_INCLUDE,
    });

    if (collab.initiatedBy === 'BRAND_INVITE') {
      await createNotification({
        userId: collab.campaign.brandId,
        title: action === 'ACCEPT' ? 'Undangan Campaign Diterima' : 'Undangan Campaign Ditolak',
        message:
          action === 'ACCEPT'
            ? `${collab.influencer.name} menerima undangan campaign "${collab.campaign.title}". Campaign kini berjalan!`
            : `${collab.influencer.name} menolak undangan campaign "${collab.campaign.title}".`,
        type: 'COLLAB_STATUS',
        targetRoute: action === 'ACCEPT' ? `/monitor/${collab.id}` : '/brand/monitor?tab=pending',
      });
    } else {
      await createNotification({
        userId: collab.influencerId,
        title: action === 'ACCEPT' ? 'Pengajuan Campaign Diterima!' : 'Pengajuan Campaign Ditolak',
        message:
          action === 'ACCEPT'
            ? `${collab.campaign.brand.name} menyetujui kerja sama untuk "${collab.campaign.title}" (Rp${lockedReward.toLocaleString('id-ID')}). Silakan kirimkan konten Anda!`
            : `${collab.campaign.brand.name} belum dapat menerima pengajuan pada "${collab.campaign.title}".`,
        type: 'COLLAB_STATUS',
        targetRoute: action === 'ACCEPT' ? `/monitor/${collab.id}` : '/influencer/monitor?tab=pengajuan',
      });
      if (collab.agencyId) {
        await createNotification({
          userId: collab.agencyId,
          title: action === 'ACCEPT' ? 'Rekomendasi Talent Diterima!' : 'Rekomendasi Talent Ditolak',
          message:
            action === 'ACCEPT'
              ? `${collab.campaign.brand.name} menerima ${collab.influencer.name} pada campaign "${collab.campaign.title}".`
              : `${collab.campaign.brand.name} menolak rekomendasi ${collab.influencer.name} pada "${collab.campaign.title}".`,
          type: 'COLLAB_STATUS',
          targetRoute: action === 'ACCEPT' ? `/monitor/${collab.id}` : '/agency/monitor?tab=pending',
        });
      }
    }

    res.json({
      collaboration: formatCollaboration(updated),
      message: action === 'ACCEPT' ? 'Kolaborasi disetujui dan sekarang berstatus Berjalan!' : 'Kolaborasi telah ditolak.',
    });
  } catch (err) {
    console.error('Respond collab error:', err);
    res.status(500).json({ error: 'Gagal memproses respons kolaborasi.' });
  }
});

// Influencer ONLY · Submit / Resubmit Content (Agency is strictly read-only on content uploads!)
router.post('/:id/submit-content', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { contentUrl, contentCaption = '' } = req.body;

    if (req.user.role === 'AGENCY') {
      return res.status(403).json({
        error: 'Pengiriman atau revisi konten hanya dapat dilakukan langsung oleh kreator pelaksana.',
      });
    }

    if (!contentUrl?.trim()) {
      return res.status(400).json({ error: 'Tautan konten / draft wajib diisi.' });
    }

    const collab = await prisma.collaboration.findUnique({ where: { id }, include: COLLAB_INCLUDE });
    if (!collab) return res.status(404).json({ error: 'Kolaborasi tidak ditemukan.' });

    const isCreator = isInfluencerRole(req.user.role) && req.user.id === collab.influencerId;
    if (!isCreator) {
      return res.status(403).json({
        error: 'Pengiriman atau revisi konten hanya dapat dilakukan langsung oleh kreator pelaksana.',
      });
    }
    if (!['ACTIVE', 'REVISION_REQUESTED', 'CONTENT_SUBMITTED'].includes(collab.status)) {
      return res.status(400).json({ error: 'Konten hanya dapat dikirim saat campaign dalam tahap produksi/revisi.' });
    }

    const updated = await prisma.collaboration.update({
      where: { id },
      data: {
        contentUrl: contentUrl.trim(),
        contentCaption: contentCaption.trim(),
        status: 'CONTENT_SUBMITTED',
        contentStatus: 'SUBMITTED',
      },
      include: COLLAB_INCLUDE,
    });

    await createNotification({
      userId: collab.campaign.brandId,
      title: 'Konten Baru Dikirim untuk Review',
      message: `${collab.influencer.name} telah mengirimkan konten untuk campaign "${collab.campaign.title}".`,
      type: 'CONTENT_SUBMITTED',
      targetRoute: `/brand/campaigns/${collab.campaignId}/content`,
    });

    res.json({
      collaboration: formatCollaboration(updated),
      message: 'Konten berhasil dikirim! Menunggu peninjauan dari Brand.',
    });
  } catch (err) {
    console.error('Submit content error:', err);
    res.status(500).json({ error: 'Gagal mengirimkan konten.' });
  }
});

// Feature 3 · Brand Minta Revisi (strictly saves brandRevisionNote without touching contentCaption!)
router.post('/:id/request-revision', requireAuth, requireRole('BRAND'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const note = (req.body.brandRevisionNote ?? req.body.revisionNote ?? '').trim();
    if (!note) {
      return res.status(400).json({ error: 'Catatan revisi wajib diisi agar kreator mengetahui hal yang perlu diperbaiki.' });
    }

    const collab = await prisma.collaboration.findUnique({ where: { id }, include: COLLAB_INCLUDE });
    if (!collab || collab.campaign.brandId !== req.user.id) {
      return res.status(404).json({ error: 'Kolaborasi tidak ditemukan.' });
    }
    if (!['CONTENT_SUBMITTED', 'ACTIVE'].includes(collab.status)) {
      return res.status(400).json({ error: 'Revisi hanya dapat diminta saat konten sedang dalam tahap review.' });
    }

    const updated = await prisma.collaboration.update({
      where: { id },
      data: {
        status: 'REVISION_REQUESTED',
        contentStatus: 'REVISION_REQUESTED',
        brandRevisionNote: note,
        revisionNote: note,
      },
      include: COLLAB_INCLUDE,
    });

    await createNotification({
      userId: collab.influencerId,
      title: 'Permintaan Revisi Konten',
      message: `${req.user.name} meminta revisi pada campaign "${collab.campaign.title}": "${note}"`,
      type: 'REVISION',
      targetRoute: `/monitor/${collab.id}?tab=konten`,
    });

    if (collab.agencyId) {
      await createNotification({
        userId: collab.agencyId,
        title: 'Revisi Konten Talent',
        message: `${req.user.name} meminta revisi untuk ${collab.influencer.name} di "${collab.campaign.title}".`,
        type: 'REVISION',
        targetRoute: `/monitor/${collab.id}?tab=konten`,
      });
    }

    res.json({
      collaboration: formatCollaboration(updated),
      message: 'Catatan revisi dari Brand berhasil dikirim ke kreator.',
    });
  } catch (err) {
    console.error('Request revision error:', err);
    res.status(500).json({ error: 'Gagal mengirim permintaan revisi.' });
  }
});

// Feature 4 Step 1 · Brand Setujui Konten -> AWAITING_TARGET_PROOF (Does NOT complete or unlock payout!)
router.post('/:id/approve-content', requireAuth, requireRole('BRAND'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const collab = await prisma.collaboration.findUnique({ where: { id }, include: COLLAB_INCLUDE });
    if (!collab || collab.campaign.brandId !== req.user.id) {
      return res.status(404).json({ error: 'Kolaborasi tidak ditemukan.' });
    }
    if (!['CONTENT_SUBMITTED', 'ACTIVE'].includes(collab.status)) {
      return res.status(400).json({ error: 'Konten tidak sedang dalam tahap menunggu review.' });
    }

    const updated = await prisma.collaboration.update({
      where: { id },
      data: {
        status: 'AWAITING_TARGET_PROOF',
        contentStatus: 'APPROVED',
        brandRevisionNote: '',
        revisionNote: '',
        targetRejectionNote: '',
      },
      include: COLLAB_INCLUDE,
    });

    await createNotification({
      userId: collab.influencerId,
      title: 'Konten Disetujui · Lanjut ke Tahap Target KPI',
      message: `${req.user.name} menyetujui konten Anda untuk "${collab.campaign.title}"! Kirim bukti pencapaian target KPI setelah target terpenuhi untuk membuka klaim reward.`,
      type: 'AWAITING_TARGET',
      targetRoute: `/monitor/${collab.id}?tab=pencapaian`,
    });

    if (collab.agencyId) {
      await createNotification({
        userId: collab.agencyId,
        title: 'Konten Talent Disetujui · Menunggu Bukti Target',
        message: `Konten ${collab.influencer.name} di "${collab.campaign.title}" disetujui Brand. Talent dapat mengunggah bukti target KPI setelah target tercapai.`,
        type: 'AWAITING_TARGET',
        targetRoute: `/monitor/${collab.id}?tab=pencapaian`,
      });
    }

    res.json({
      collaboration: formatCollaboration(updated),
      message: 'Konten disetujui! Kolaborasi berlanjut ke tahap pengejaran & unggah bukti target KPI.',
    });
  } catch (err) {
    console.error('Approve content error:', err);
    res.status(500).json({ error: 'Gagal menyetujui konten.' });
  }
});

// Feature 4 Step 2 · Influencer ONLY submits KPI Target Proof (Agency is strictly read-only!)
router.post('/:id/submit-target-proof', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (req.user.role === 'AGENCY') {
      return res.status(403).json({
        error: 'Pengiriman bukti pencapaian target KPI hanya dapat dilakukan langsung oleh kreator pelaksana.',
      });
    }

    const {
      achievedViews,
      achievedLikes = 0,
      achievedComments = 0,
      achievedEr,
      targetProofUrl = '',
      targetProofImage = '',
      targetProofNote = '',
    } = req.body;

    const viewsNum = Number(achievedViews ?? 0);
    if (Number.isNaN(viewsNum) || viewsNum < 0) {
      return res.status(400).json({ error: 'Masukkan jumlah Views aktual yang valid (minimal 0).' });
    }
    if (!targetProofUrl.trim() && !targetProofImage.trim()) {
      return res.status(400).json({ error: 'Sertakan minimal tautan bukti insight atau unggah screenshot bukti pencapaian.' });
    }

    const collab = await prisma.collaboration.findUnique({ where: { id }, include: COLLAB_INCLUDE });
    if (!collab) return res.status(404).json({ error: 'Kolaborasi tidak ditemukan.' });

    const isCreator = isInfluencerRole(req.user.role) && req.user.id === collab.influencerId;
    if (!isCreator) {
      return res.status(403).json({
        error: 'Pengiriman bukti pencapaian target KPI hanya dapat dilakukan langsung oleh kreator pelaksana.',
      });
    }
    if (!['AWAITING_TARGET_PROOF', 'TARGET_PROOF_SUBMITTED'].includes(collab.status)) {
      return res.status(400).json({ error: 'Bukti target hanya dapat dikirim setelah konten disetujui oleh Brand.' });
    }

    const likesNum = Math.max(0, Number(achievedLikes) || 0);
    const commentsNum = Math.max(0, Number(achievedComments) || 0);
    const erNum =
      achievedEr !== undefined && achievedEr !== ''
        ? Number(achievedEr)
        : Number((((likesNum + commentsNum) / Math.max(viewsNum, 1)) * 100).toFixed(2));

    const updated = await prisma.collaboration.update({
      where: { id },
      data: {
        status: 'TARGET_PROOF_SUBMITTED',
        targetProofUrl: targetProofUrl.trim(),
        targetProofImage: targetProofImage.trim(),
        targetProofNote: targetProofNote.trim(),
        targetRejectionNote: '',
        achievedViews: viewsNum,
        achievedLikes: likesNum,
        achievedComments: commentsNum,
        views: viewsNum,
        likes: likesNum,
        comments: commentsNum,
        achievedEr: erNum,
      },
      include: COLLAB_INCLUDE,
    });

    await createNotification({
      userId: collab.campaign.brandId,
      title: 'Bukti Target KPI Siap Dikonfirmasi',
      message: `${collab.influencer.name} telah mengirimkan bukti pencapaian ${viewsNum.toLocaleString('id-ID')} views untuk "${collab.campaign.title}".`,
      type: 'TARGET_PROOF',
      targetRoute: `/brand/campaigns/${collab.campaignId}/content`,
    });

    res.json({
      collaboration: formatCollaboration(updated),
      message: 'Bukti pencapaian target berhasil dikirim! Menunggu konfirmasi dari Brand.',
    });
  } catch (err) {
    console.error('Submit target proof error:', err);
    res.status(500).json({ error: 'Gagal mengirim bukti pencapaian target.' });
  }
});

// Feature 4 Step 3a · Brand Rejects Target Proof / Requests New Proof
router.post('/:id/reject-target-proof', requireAuth, requireRole('BRAND'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const note = (req.body.targetRejectionNote || '').trim();
    if (!note) {
      return res.status(400).json({ error: 'Catatan alasan permintaan bukti ulang wajib diisi.' });
    }

    const collab = await prisma.collaboration.findUnique({ where: { id }, include: COLLAB_INCLUDE });
    if (!collab || collab.campaign.brandId !== req.user.id) {
      return res.status(404).json({ error: 'Kolaborasi tidak ditemukan.' });
    }
    if (collab.status !== 'TARGET_PROOF_SUBMITTED') {
      return res.status(400).json({ error: 'Kolaborasi tidak dalam tahap verifikasi bukti target.' });
    }

    const updated = await prisma.collaboration.update({
      where: { id },
      data: {
        status: 'AWAITING_TARGET_PROOF',
        targetRejectionNote: note,
      },
      include: COLLAB_INCLUDE,
    });

    await createNotification({
      userId: collab.influencerId,
      title: 'Bukti Target Perlu Diunggah Ulang',
      message: `${req.user.name} meminta bukti pencapaian ulang untuk "${collab.campaign.title}": "${note}"`,
      type: 'TARGET_REJECTED',
      targetRoute: `/monitor/${collab.id}?tab=pencapaian`,
    });

    if (collab.agencyId) {
      await createNotification({
        userId: collab.agencyId,
        title: 'Bukti Target Talent Diminta Ulang',
        message: `${req.user.name} meminta bukti target ulang untuk ${collab.influencer.name} di "${collab.campaign.title}".`,
        type: 'TARGET_REJECTED',
        targetRoute: `/monitor/${collab.id}?tab=pencapaian`,
      });
    }

    res.json({
      collaboration: formatCollaboration(updated),
      message: 'Permintaan bukti target ulang berhasil dikirim ke kreator.',
    });
  } catch (err) {
    console.error('Reject target proof error:', err);
    res.status(500).json({ error: 'Gagal meminta bukti target ulang.' });
  }
});

// Feature 4 Step 3b · Brand Confirms Target Achieved -> COMPLETED & UNLOCKS PAYOUT!
async function handleConfirmTarget(req, res) {
  try {
    const id = Number(req.params.id);
    const collab = await prisma.collaboration.findUnique({ where: { id }, include: COLLAB_INCLUDE });
    if (!collab || collab.campaign.brandId !== req.user.id) {
      return res.status(404).json({ error: 'Kolaborasi tidak ditemukan.' });
    }
    if (!['TARGET_PROOF_SUBMITTED', 'AWAITING_TARGET_PROOF'].includes(collab.status)) {
      return res.status(400).json({
        error: 'Setujui konten terlebih dahulu dan pastikan kreator telah mengunggah bukti pencapaian target KPI.',
      });
    }

    const targetViews = Math.max(collab.campaign.targetViews || 50000, 10000);
    const views = collab.achievedViews || collab.views || Number(req.body.views) || targetViews;
    const likes = collab.achievedLikes || collab.likes || Number(req.body.likes) || Math.round(views * 0.07);
    const comments = collab.achievedComments || collab.comments || Number(req.body.comments) || Math.round(likes * 0.05);
    const achievedEr =
      collab.achievedEr ||
      Number(req.body.achievedEr) ||
      Number((((likes + comments) / Math.max(views, 1)) * 100).toFixed(2));

    const updated = await prisma.collaboration.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        contentStatus: 'APPROVED',
        targetRejectionNote: '',
        views,
        likes,
        comments,
        achievedViews: views,
        achievedLikes: likes,
        achievedComments: comments,
        achievedEr,
      },
      include: COLLAB_INCLUDE,
    });

    await createNotification({
      userId: collab.influencerId,
      title: 'Target KPI Dikonfirmasi · Reward Siap Diklaim!',
      message: `${req.user.name} mengonfirmasi pencapaian target Anda untuk "${collab.campaign.title}". Klaim reward Anda sekarang!`,
      type: 'REWARD_READY',
      targetRoute: `/payout/claim/${collab.id}`,
    });

    if (collab.agencyId) {
      await createNotification({
        userId: collab.agencyId,
        title: 'Target Talent Dikonfirmasi · Komisi Siap Diklaim',
        message: `Target KPI ${collab.influencer.name} di "${collab.campaign.title}" telah dikonfirmasi Brand. Komisi agency siap dicairkan!`,
        type: 'REWARD_READY',
        targetRoute: '/agency/commission',
      });
    }

    res.json({
      collaboration: formatCollaboration(updated),
      message: 'Target KPI dikonfirmasi & campaign selesai! Reward kini terbuka untuk diklaim oleh kreator.',
    });
  } catch (err) {
    console.error('Confirm target error:', err);
    res.status(500).json({ error: 'Gagal mengonfirmasi pencapaian target.' });
  }
}

router.post('/:id/confirm-target', requireAuth, requireRole('BRAND'), handleConfirmTarget);
router.post('/:id/approve-complete', requireAuth, requireRole('BRAND'), handleConfirmTarget);

export default router;
