export function formatRupiah(amount) {
  const num = Math.round(Number(amount) || 0);
  return 'Rp' + num.toLocaleString('id-ID');
}

export function formatRupiahShort(amount) {
  const num = Number(amount) || 0;
  if (num >= 1_000_000) {
    const jt = num / 1_000_000;
    return `Rp${Number.isInteger(jt) ? jt : jt.toFixed(1).replace('.', ',')} jt`;
  }
  if (num >= 1_000) {
    return `Rp${Math.round(num / 1_000)} rb`;
  }
  return formatRupiah(num);
}

export function formatCampaignPrice(campaign) {
  if (!campaign) return 'Rp0';
  const pricingType = campaign.pricingType || 'FIXED';
  if (pricingType === 'RANGED') {
    const min = campaign.rewardMin ?? campaign.rewardAmount ?? 0;
    const max = campaign.rewardMax ?? campaign.rewardAmount ?? 0;
    if (min !== max) return `${formatRupiah(min)} – ${formatRupiah(max)}`;
    return formatRupiah(max);
  }
  return formatRupiah(campaign.rewardAmount ?? campaign.reward ?? 0);
}

export function formatCampaignPriceShort(campaign) {
  if (!campaign) return 'Rp0';
  const pricingType = campaign.pricingType || 'FIXED';
  if (pricingType === 'RANGED') {
    const min = campaign.rewardMin ?? campaign.rewardAmount ?? 0;
    const max = campaign.rewardMax ?? campaign.rewardAmount ?? 0;
    if (min !== max) return `${formatRupiahShort(min)} – ${formatRupiahShort(max)}`;
    return formatRupiahShort(max);
  }
  return formatRupiahShort(campaign.rewardAmount ?? campaign.reward ?? 0);
}

export function getCampaignPricingTag(campaign) {
  if (!campaign) return 'Harga Tetap';
  return (campaign.pricingType || 'FIXED') === 'RANGED' ? 'Bisa Ditawar' : 'Harga Tetap';
}

export function formatCompactNumber(num) {
  const n = Number(num) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return n.toLocaleString('id-ID');
}

export function formatDateID(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeID(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isInfluencerUser(userOrRole) {
  const role = typeof userOrRole === 'string' ? userOrRole : userOrRole?.role;
  return ['INFLUENCER', 'INFLUENCER_INDEPENDENT', 'INFLUENCER_MANAGEMENT'].includes(role);
}

export function isManagedUser(user) {
  if (!user) return false;
  return isInfluencerUser(user) && Boolean(user.agencyId || user.agency);
}

export function getRoleLabel(userOrRole) {
  if (userOrRole && typeof userOrRole === 'object') {
    if (userOrRole.role === 'BRAND') return 'Brand';
    if (userOrRole.role === 'AGENCY') return 'Agency / Management';
    if (isInfluencerUser(userOrRole)) {
      return isManagedUser(userOrRole)
        ? `Influencer · Management`
        : 'Influencer · Independent';
    }
    return userOrRole.role || '';
  }
  switch (userOrRole) {
    case 'BRAND':
      return 'Brand';
    case 'INFLUENCER':
      return 'Influencer';
    case 'INFLUENCER_INDEPENDENT':
      return 'Influencer · Independent';
    case 'INFLUENCER_MANAGEMENT':
      return 'Influencer · Management';
    case 'AGENCY':
      return 'Agency / Management';
    default:
      return userOrRole || '';
  }
}

export function getRoleShortLabel(userOrRole) {
  if (userOrRole && typeof userOrRole === 'object') {
    if (userOrRole.role === 'BRAND') return 'Brand';
    if (userOrRole.role === 'AGENCY') return 'Agency';
    if (isInfluencerUser(userOrRole)) {
      return isManagedUser(userOrRole) ? 'Influencer · Mgmt' : 'Influencer';
    }
    return userOrRole.role || '';
  }
  switch (userOrRole) {
    case 'BRAND':
      return 'Brand';
    case 'INFLUENCER':
      return 'Influencer';
    case 'INFLUENCER_INDEPENDENT':
      return 'Independent';
    case 'INFLUENCER_MANAGEMENT':
      return 'Management';
    case 'AGENCY':
      return 'Agency';
    default:
      return userOrRole || '';
  }
}

export const IN_PROGRESS_STATUSES = [
  'ACTIVE',
  'CONTENT_SUBMITTED',
  'REVISION_REQUESTED',
  'AWAITING_TARGET_PROOF',
  'TARGET_PROOF_SUBMITTED',
];

export function normalizeSearchText(raw = '') {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

export function formatAgencyFeeLabel(entity) {
  if (!entity) return 'Komisi 0%';
  const feeType = entity.agencyFeeType === 'FIXED' ? 'FIXED' : 'PERCENTAGE';
  if (feeType === 'FIXED') {
    const fixed = Math.round(Number(entity.agencyFixedFee || 0));
    return `Fee Tetap ${formatRupiah(fixed)}`;
  }
  const pct = Number(
    entity.commissionRate ??
      entity.defaultCommissionPct ??
      entity.commissionPct ??
      entity.agencyCommissionPct ??
      0
  );
  return `Komisi ${pct}%`;
}

export function calculateAgencyFeePreview({
  agreedReward = 0,
  isManaged = true,
  agencyFeeType = 'PERCENTAGE',
  commissionPct = 0,
  agencyFixedFee = 0,
}) {
  const grossAmount = Math.round(Number(agreedReward) || 0);
  const platformFeeAmount = Math.round(grossAmount * 0.05);
  const netAfterPlatformFee = Math.max(0, grossAmount - platformFeeAmount);

  if (!isManaged) {
    return {
      grossAmount,
      platformFeeAmount,
      netAfterPlatformFee,
      agencyFeeType: 'PERCENTAGE',
      agencyCommissionPct: 0,
      agencyFixedFee: 0,
      agencyCommissionAmount: 0,
      feeCapped: false,
      influencerNet: netAfterPlatformFee,
    };
  }

  const feeType = agencyFeeType === 'FIXED' ? 'FIXED' : 'PERCENTAGE';
  const pct = Math.max(0, Number(commissionPct) || 0);
  const fixed = Math.max(0, Math.round(Number(agencyFixedFee) || 0));

  let agencyCommissionAmount = 0;
  let feeCapped = false;

  if (feeType === 'FIXED') {
    feeCapped = fixed > netAfterPlatformFee;
    agencyCommissionAmount = Math.min(fixed, netAfterPlatformFee);
  } else {
    agencyCommissionAmount = Math.round((netAfterPlatformFee * pct) / 100);
  }

  return {
    grossAmount,
    platformFeeAmount,
    netAfterPlatformFee,
    agencyFeeType: feeType,
    agencyCommissionPct: feeType === 'PERCENTAGE' ? pct : 0,
    agencyFixedFee: feeType === 'FIXED' ? fixed : 0,
    agencyCommissionAmount,
    feeCapped,
    influencerNet: Math.max(0, netAfterPlatformFee - agencyCommissionAmount),
  };
}

export const CATEGORIES = [
  'Beauty & Skincare',
  'Food & Beverage',
  'Food & Culinary',
  'Tech & Gaming',
  'Fashion & Lifestyle',
  'Health & Fitness',
  'Travel & Edukasi',
];

export const PLATFORMS = ['Instagram', 'TikTok', 'YouTube', 'X'];
