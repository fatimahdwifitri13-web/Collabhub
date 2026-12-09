import express from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { calculatePayoutBreakdown, createNotification, generateTransactionCode } from '../lib/helpers.js';

const router = express.Router();

function resolveLiveFeeScheme(collab, existingPayout) {
  // If collaboration was created under an agency, preserve its fee agreement even if talent left later!
  const hadAgency = Boolean(collab.agencyId);
  if (!hadAgency) {
    return { isManaged: false, agencyFeeType: 'PERCENTAGE', commissionPct: 0, agencyFixedFee: 0 };
  }
  if (existingPayout) {
    return {
      isManaged: true,
      agencyFeeType: existingPayout.agencyFeeType || 'PERCENTAGE',
      commissionPct: existingPayout.agencyCommissionPct || 0,
      agencyFixedFee: existingPayout.agencyFixedFee || 0,
    };
  }
  const stillUnderSameAgency = collab.influencer.agencyId === collab.agencyId;
  return {
    isManaged: true,
    agencyFeeType: stillUnderSameAgency
      ? collab.influencer.agencyFeeType || 'PERCENTAGE'
      : collab.agencyFeeType || 'PERCENTAGE',
    commissionPct: stillUnderSameAgency
      ? collab.influencer.defaultCommissionPct || 0
      : collab.agencyCommissionPct || 0,
    agencyFixedFee: stillUnderSameAgency
      ? collab.influencer.agencyFixedFee || 0
      : collab.agencyFixedFee || 0,
  };
}

// Preview Payout Breakdown (STRICTLY locked until status === 'COMPLETED')
router.get('/preview/:collaborationId', requireAuth, requireRole('INFLUENCER', 'AGENCY'), async (req, res) => {
  try {
    const collaborationId = Number(req.params.collaborationId);
    const collab = await prisma.collaboration.findUnique({
      where: { id: collaborationId },
      include: {
        campaign: { include: { brand: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } } } },
        influencer: {
          select: {
            id: true,
            name: true,
            username: true,
            role: true,
            agencyFeeType: true,
            defaultCommissionPct: true,
            agencyFixedFee: true,
            agencyId: true,
          },
        },
        agency: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } },
        payouts: true,
      },
    });
    if (!collab) return res.status(404).json({ error: 'Kolaborasi tidak ditemukan.' });

    const recipientType = req.user.role === 'AGENCY' ? 'AGENCY' : 'INFLUENCER';
    if (recipientType === 'INFLUENCER' && collab.influencerId !== req.user.id) {
      return res.status(403).json({ error: 'Anda tidak berhak mengklaim reward kolaborasi ini.' });
    }
    if (recipientType === 'AGENCY' && collab.agencyId !== req.user.id) {
      return res.status(403).json({ error: 'Anda tidak berhak mengklaim komisi kolaborasi ini.' });
    }
    if (collab.status !== 'COMPLETED') {
      return res.status(400).json({
        error: 'Reward hanya dapat diklaim setelah bukti pencapaian target KPI dikonfirmasi selesai oleh Brand.',
      });
    }

    const existingPayout = collab.payouts.find((p) => p.recipientType === recipientType) || null;
    const feeScheme = resolveLiveFeeScheme(collab, existingPayout);

    const breakdown = calculatePayoutBreakdown({
      agreedReward: collab.agreedReward,
      ...feeScheme,
      recipientType,
    });

    res.json({
      collaboration: collab,
      recipientType,
      breakdown,
      existingPayout,
    });
  } catch (err) {
    console.error('Payout preview error:', err);
    res.status(500).json({ error: 'Gagal menghitung rincian pencairan.' });
  }
});

// Claim Reward / Commission
router.post('/claim', requireAuth, requireRole('INFLUENCER', 'AGENCY'), async (req, res) => {
  try {
    const { collaborationId, paymentMethod, providerName, accountNumber, accountHolder } = req.body;
    if (!collaborationId || !paymentMethod || !providerName?.trim() || !accountNumber?.trim() || !accountHolder?.trim()) {
      return res.status(400).json({ error: 'Lengkapi metode pembayaran, bank/e-wallet, nomor rekening, dan nama pemilik.' });
    }

    const collab = await prisma.collaboration.findUnique({
      where: { id: Number(collaborationId) },
      include: {
        campaign: { include: { brand: { select: { id: true, name: true } } } },
        influencer: {
          select: {
            id: true,
            name: true,
            role: true,
            agencyFeeType: true,
            defaultCommissionPct: true,
            agencyFixedFee: true,
            agencyId: true,
          },
        },
        agency: { select: { id: true, name: true } },
        payouts: true,
      },
    });
    if (!collab) return res.status(404).json({ error: 'Kolaborasi tidak ditemukan.' });
    if (collab.status !== 'COMPLETED') {
      return res.status(400).json({ error: 'Target KPI belum dikonfirmasi selesai oleh Brand. Pencairan masih terkunci.' });
    }

    const recipientType = req.user.role === 'AGENCY' ? 'AGENCY' : 'INFLUENCER';
    if (recipientType === 'INFLUENCER' && collab.influencerId !== req.user.id) {
      return res.status(403).json({ error: 'Akses pencairan ditolak.' });
    }
    if (recipientType === 'AGENCY' && collab.agencyId !== req.user.id) {
      return res.status(403).json({ error: 'Akses pencairan komisi ditolak.' });
    }

    const alreadyClaimed = collab.payouts.find((p) => p.recipientType === recipientType);
    if (alreadyClaimed) {
      return res.status(409).json({
        error: 'Reward untuk kolaborasi ini sudah pernah diklaim.',
        payout: alreadyClaimed,
      });
    }

    const feeScheme = resolveLiveFeeScheme(collab, null);
    const breakdown = calculatePayoutBreakdown({
      agreedReward: collab.agreedReward,
      ...feeScheme,
      recipientType,
    });

    let transactionCode = generateTransactionCode();
    while (await prisma.payout.findUnique({ where: { transactionCode } })) {
      transactionCode = generateTransactionCode();
    }

    const payout = await prisma.payout.create({
      data: {
        collaborationId: collab.id,
        recipientId: req.user.id,
        recipientType,
        grossAmount: breakdown.grossAmount,
        platformFeePct: recipientType === 'AGENCY' ? 0 : breakdown.platformFeePct,
        platformFeeAmount: recipientType === 'AGENCY' ? 0 : breakdown.platformFeeAmount,
        agencyFeeType: breakdown.agencyFeeType,
        agencyCommissionPct: breakdown.agencyCommissionPct,
        agencyFixedFee: breakdown.agencyFixedFee,
        agencyCommissionAmount: breakdown.agencyCommissionAmount,
        netAmount: breakdown.netAmount,
        paymentMethod,
        providerName: providerName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolder: accountHolder.trim(),
        transactionCode,
        status: 'PROCESSED',
      },
      include: {
        collaboration: {
          include: {
            campaign: { include: { brand: { select: { id: true, name: true } } } },
            influencer: { select: { id: true, name: true, role: true } },
            agency: { select: { id: true, name: true } },
          },
        },
      },
    });

    await createNotification({
      userId: req.user.id,
      title: 'Pencairan Dana Berhasil',
      message: `Transaksi ${payout.transactionCode} sebesar Rp${payout.netAmount.toLocaleString('id-ID')} telah dicairkan ke ${payout.providerName}.`,
      type: 'PAYOUT',
      targetRoute: `/payout/receipt/${payout.id}`,
    });

    res.status(201).json({
      payout,
      message: `Pencairan berhasil diproses dengan ID ${payout.transactionCode}!`,
    });
  } catch (err) {
    console.error('Claim payout error:', err);
    res.status(500).json({ error: 'Gagal memproses klaim pencairan.' });
  }
});

// Wallet & Payout History (ONLY COMPLETED collaborations unlock balance)
router.get('/', requireAuth, requireRole('INFLUENCER', 'AGENCY'), async (req, res) => {
  try {
    const recipientType = req.user.role === 'AGENCY' ? 'AGENCY' : 'INFLUENCER';

    const payouts = await prisma.payout.findMany({
      where: { recipientId: req.user.id },
      include: {
        collaboration: {
          include: {
            campaign: { include: { brand: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } } } },
            influencer: { select: { id: true, name: true, role: true } },
            agency: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const completedWhere =
      recipientType === 'AGENCY'
        ? { agencyId: req.user.id, status: 'COMPLETED' }
        : { influencerId: req.user.id, status: 'COMPLETED' };

    const completedCollabs = await prisma.collaboration.findMany({
      where: completedWhere,
      include: {
        campaign: { include: { brand: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } } } },
        influencer: {
          select: {
            id: true,
            name: true,
            role: true,
            agencyId: true,
            agencyFeeType: true,
            defaultCommissionPct: true,
            agencyFixedFee: true,
          },
        },
        agency: { select: { id: true, name: true } },
        payouts: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    let totalGross = 0;
    let totalPlatformFee = 0;
    let totalAgencyCommission = 0;
    let totalNetClaimed = 0;
    let availableToClaim = 0;
    const readyToClaim = [];

    for (const c of completedCollabs) {
      const existing = c.payouts.find((p) => p.recipientType === recipientType);
      const feeScheme = resolveLiveFeeScheme(c, existing);

      const breakdown = calculatePayoutBreakdown({
        agreedReward: c.agreedReward,
        ...feeScheme,
        recipientType,
      });

      totalGross += breakdown.grossAmount;
      if (recipientType === 'INFLUENCER') {
        totalPlatformFee += breakdown.platformFeeAmount;
      }
      totalAgencyCommission += breakdown.agencyCommissionAmount;

      if (existing) {
        totalNetClaimed += existing.netAmount;
      } else {
        availableToClaim += breakdown.netAmount;
        readyToClaim.push({
          collaborationId: c.id,
          campaignTitle: c.campaign.title,
          brandName: c.campaign.brand.name,
          influencerName: c.influencer.name,
          completedAt: c.updatedAt,
          breakdown,
        });
      }
    }

    res.json({
      summary: {
        totalGross,
        totalPlatformFee,
        totalAgencyCommission,
        totalNetClaimed,
        availableToClaim,
        completedCount: completedCollabs.length,
        payoutCount: payouts.length,
      },
      readyToClaim,
      payouts,
    });
  } catch (err) {
    console.error('List payouts error:', err);
    res.status(500).json({ error: 'Gagal memuat data dompet dan riwayat pencairan.' });
  }
});

// Single Payout Receipt
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const payout = await prisma.payout.findUnique({
      where: { id },
      include: {
        recipient: { select: { id: true, name: true, email: true, role: true } },
        collaboration: {
          include: {
            campaign: { include: { brand: { select: { id: true, name: true, avatarInitials: true, avatarUrl: true } } } },
            influencer: { select: { id: true, name: true, role: true } },
            agency: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!payout) return res.status(404).json({ error: 'Bukti transaksi tidak ditemukan.' });
    if (
      payout.recipientId !== req.user.id &&
      payout.collaboration.campaign.brandId !== req.user.id &&
      payout.collaboration.agencyId !== req.user.id
    ) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke bukti transaksi ini.' });
    }
    res.json({ payout });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat bukti transaksi.' });
  }
});

export default router;
