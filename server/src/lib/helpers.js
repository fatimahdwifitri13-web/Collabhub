import crypto from 'crypto';
import prisma from './prisma.js';

export const INFLUENCER_ROLES = ['INFLUENCER', 'INFLUENCER_INDEPENDENT', 'INFLUENCER_MANAGEMENT'];

export function isInfluencerRole(role) {
  return INFLUENCER_ROLES.includes(role);
}

export function isManagedInfluencer(user) {
  return Boolean(user && isInfluencerRole(user.role) && user.agencyId);
}

export function normalizeRole(role) {
  if (isInfluencerRole(role)) return 'INFLUENCER';
  return role;
}

export function normalizeUsernameInput(raw = '') {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 24);
}

export function normalizeSearchQuery(raw = '') {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

export function generateInviteToken() {
  return crypto.randomBytes(10).toString('hex');
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export async function makeUniqueUsername(baseName) {
  const slug =
    (baseName || 'user')
      .toLowerCase()
      .replace(/^@+/, '')
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 18) || 'creator';

  let candidate = slug;
  let counter = 1;
  while (await prisma.user.findUnique({ where: { username: candidate } })) {
    candidate = `${slug}${counter}`;
    counter += 1;
  }
  return candidate;
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  safe.role = normalizeRole(safe.role);
  safe.agencyFeeType = safe.agencyFeeType === 'FIXED' ? 'FIXED' : 'PERCENTAGE';
  safe.defaultCommissionPct = Number(safe.defaultCommissionPct ?? 0);
  safe.commissionRate = safe.defaultCommissionPct;
  safe.agencyFixedFee = Math.round(Number(safe.agencyFixedFee ?? 0));
  safe.isManaged = Boolean(safe.role === 'INFLUENCER' && safe.agencyId);
  if (safe.agency && safe.agency.passwordHash) {
    const { passwordHash: _ap, ...safeAgency } = safe.agency;
    safe.agency = safeAgency;
  }
  if (Array.isArray(safe.talents)) {
    safe.talents = safe.talents.map((t) => sanitizeUser(t));
  }
  return safe;
}

export function formatFeeDescription({ agencyFeeType = 'PERCENTAGE', commissionPct = 0, agencyFixedFee = 0 }) {
  if (agencyFeeType === 'FIXED') {
    return `Fee Tetap Rp${Math.round(Number(agencyFixedFee) || 0).toLocaleString('id-ID')}`;
  }
  return `Komisi ${Number(commissionPct) || 0}%`;
}

export function parseCampaignPlatforms(input) {
  let rawList = [];
  if (Array.isArray(input)) {
    rawList = input;
  } else if (typeof input === 'string' && input.trim()) {
    rawList = input.split(/\s*(?:·|,|\||\+|\/(?=\s*(?:Instagram|TikTok|YouTube|X)))\s*/i);
  }
  const seen = new Set();
  const result = [];
  for (const item of rawList) {
    let val = String(item || '').trim();
    if (!val) continue;
    if (/^x(\s*\/\s*twitter)?$/i.test(val) || /^twitter$/i.test(val)) val = 'X';
    else if (/^instagram$/i.test(val)) val = 'Instagram';
    else if (/^tiktok$/i.test(val)) val = 'TikTok';
    else if (/^youtube$/i.test(val)) val = 'YouTube';
    const key = val.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(val);
    }
  }
  return result;
}

export async function agencyHasPrivateCampaignAccess(agencyId, campaign, rawToken = '') {
  if (!campaign) return false;
  if (campaign.visibility !== 'PRIVATE') return true;

  const token = String(rawToken || '').trim();
  if (token && campaign.inviteToken && campaign.inviteToken === token && campaign.inviteLinkActive !== false) {
    return true;
  }

  // Check if any collaboration involves this agency or one of its talents
  const collabMatch = await prisma.collaboration.findFirst({
    where: {
      campaignId: campaign.id,
      OR: [{ agencyId }, { influencer: { agencyId } }],
    },
    select: { id: true },
  });
  if (collabMatch) return true;

  // Check if a talent in this agency's roster sent a coordination/recommendation request for this private campaign
  const routePatterns = [
    `/campaigns/${campaign.id}`,
    `/agency/campaigns/${campaign.id}/select-talent`,
  ];
  if (campaign.inviteToken) {
    routePatterns.push(`/campaigns/invite/${campaign.inviteToken}`);
  }

  const notifMatch = await prisma.notification.findFirst({
    where: {
      userId: agencyId,
      type: 'COORDINATION',
      OR: routePatterns.map((p) => ({ targetRoute: { contains: p } })),
    },
    select: { id: true },
  });
  return Boolean(notifMatch);
}

export function formatCampaignPricing(campaign) {
  if (!campaign) return campaign;
  const pricingType = campaign.pricingType || 'FIXED';
  const reward = campaign.rewardAmount ?? 0;
  const rewardMin = pricingType === 'RANGED' ? (campaign.rewardMin ?? reward) : reward;
  const rewardMax = pricingType === 'RANGED' ? (campaign.rewardMax ?? reward) : reward;
  const platforms = parseCampaignPlatforms(campaign.platforms?.length ? campaign.platforms : campaign.platform);
  const resolvedPlatforms = platforms.length > 0 ? platforms : ['Instagram'];
  return {
    ...campaign,
    platforms: resolvedPlatforms,
    platform: resolvedPlatforms.join(' · '),
    targetViews: Math.max(0, Number(campaign.targetViews ?? 0)),
    targetLikes: Math.max(0, Number(campaign.targetLikes ?? 0)),
    targetComments: Math.max(0, Number(campaign.targetComments ?? 0)),
    targetEr: Math.max(0, Number(campaign.targetEr ?? 0)),
    pricingType,
    reward,
    rewardMin,
    rewardMax,
    allowNegotiateUp: Boolean(campaign.allowNegotiateUp),
    inviteLinkActive: campaign.inviteLinkActive !== false,
  };
}

export function formatCollaboration(collab) {
  if (!collab) return collab;
  const proposedReward = collab.proposedReward ?? collab.agreedReward;
  const brandRevisionNote = collab.brandRevisionNote || collab.revisionNote || '';
  const achievedViews = collab.achievedViews || collab.views || 0;
  const achievedLikes = collab.achievedLikes || collab.likes || 0;
  const achievedComments = collab.achievedComments || collab.comments || 0;
  const agencyFeeType = collab.agencyFeeType === 'FIXED' ? 'FIXED' : 'PERCENTAGE';
  const agencyCommissionPct = Number(collab.agencyCommissionPct ?? 0);
  const agencyFixedFee = Math.round(Number(collab.agencyFixedFee ?? 0));

  return {
    ...collab,
    proposedReward,
    selectedRateCardId: collab.rateCardId ?? null,
    pricingDiffStatus: collab.pricingDiffStatus || 'MATCH',
    negotiationNote: collab.negotiationNote || '',
    agencyFeeType,
    agencyCommissionPct,
    agencyFixedFee,
    brandRevisionNote,
    revisionNote: brandRevisionNote,
    achievedViews,
    achievedLikes,
    achievedComments,
    views: achievedViews,
    likes: achievedLikes,
    comments: achievedComments,
    campaign: collab.campaign ? formatCampaignPricing(collab.campaign) : collab.campaign,
    influencer: collab.influencer ? sanitizeUser(collab.influencer) : collab.influencer,
  };
}

export async function createNotification({ userId, title, message, type = 'INFO', targetRoute = '/' }) {
  try {
    return await prisma.notification.create({
      data: { userId, title, message, type, targetRoute },
    });
  } catch (err) {
    console.error('Notification error:', err.message);
    return null;
  }
}

export function calculatePayoutBreakdown({
  agreedReward,
  isManaged,
  influencerRole,
  agencyFeeType = 'PERCENTAGE',
  commissionPct = 0,
  agencyFixedFee = 0,
  recipientType,
}) {
  const grossAmount = Math.round(Number(agreedReward) || 0);
  const platformFeePct = 5.0;
  const platformFeeAmount = Math.round((grossAmount * platformFeePct) / 100);
  const netAfterPlatformFee = Math.max(0, grossAmount - platformFeeAmount);

  const feeType = agencyFeeType === 'FIXED' ? 'FIXED' : 'PERCENTAGE';
  const rawPct = Math.max(0, Number(commissionPct) || 0);
  const rawFixed = Math.max(0, Math.round(Number(agencyFixedFee) || 0));

  const managed =
    typeof isManaged === 'boolean'
      ? isManaged
      : influencerRole === 'INFLUENCER_MANAGEMENT' || (feeType === 'FIXED' ? rawFixed > 0 : rawPct > 0);

  const effectiveFeeType = managed ? feeType : 'PERCENTAGE';
  const effectiveCommissionPct = managed && feeType === 'PERCENTAGE' ? rawPct : 0;
  const effectiveFixedFee = managed && feeType === 'FIXED' ? rawFixed : 0;

  let agencyCommissionAmount = 0;
  let feeCapped = false;

  if (managed) {
    if (feeType === 'FIXED') {
      feeCapped = effectiveFixedFee > netAfterPlatformFee;
      agencyCommissionAmount = Math.min(effectiveFixedFee, netAfterPlatformFee);
    } else {
      agencyCommissionAmount = Math.round((netAfterPlatformFee * effectiveCommissionPct) / 100);
    }
  }

  let netAmount;
  if (recipientType === 'AGENCY') {
    netAmount = agencyCommissionAmount;
  } else {
    netAmount = Math.max(0, netAfterPlatformFee - agencyCommissionAmount);
  }

  return {
    grossAmount,
    platformFeePct,
    platformFeeAmount,
    netAfterPlatformFee,
    agencyFeeType: effectiveFeeType,
    agencyCommissionPct: effectiveCommissionPct,
    agencyFixedFee: effectiveFixedFee,
    agencyCommissionAmount,
    feeCapped,
    netAmount,
  };
}

export function generateTransactionCode() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `CH-PAY-${y}${m}${d}-${rand}`;
}

export function canManageUserProfile(actor, targetUser) {
  if (!actor || !targetUser) return false;
  if (actor.id === targetUser.id) return true;
  if (actor.role === 'AGENCY' && targetUser.agencyId === actor.id) return true;
  return false;
}
