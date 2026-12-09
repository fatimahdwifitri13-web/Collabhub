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

export function formatKpiValue(num, isPercent = false) {
  const n = Number(num) || 0;
  if (isPercent) {
    return `${Number(n.toFixed(2)).toString().replace('.', ',')}%`;
  }
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}K`;
  return Math.round(n).toLocaleString('id-ID');
}

export function formatCampaignKpiSummary(campaign, { prefix = 'Target: ' } = {}) {
  if (!campaign) return 'Target KPI Fleksibel';
  const parts = [];
  const views = Number(campaign.targetViews || 0);
  const likes = Number(campaign.targetLikes || 0);
  const comments = Number(campaign.targetComments || 0);
  const er = Number(campaign.targetEr || 0);

  if (views > 0) parts.push(`${formatKpiValue(views)} Views`);
  if (likes > 0) parts.push(`${formatKpiValue(likes)} Likes`);
  if (comments > 0) parts.push(`${formatKpiValue(comments)} Komentar`);
  if (er > 0) parts.push(`${formatKpiValue(er, true)} ER`);

  if (parts.length === 0) return 'Target KPI Fleksibel';
  return `${prefix}${parts.join(' · ')}`;
}

export function evaluateKpiMetric(actual, target, { isPercent = false } = {}) {
  const t = Number(target || 0);
  const a = Number(actual || 0);

  if (t <= 0) {
    return {
      hasTarget: false,
      pct: 0,
      barPct: 0,
      tone: 'muted',
      targetFormatted: '',
      statusText: 'Tanpa target',
      hubText: 'Tanpa target',
      textClass: 'text-[#8C7680]',
      barClass: 'bg-[#7A2E4D]',
    };
  }

  const pct = Math.round((a / t) * 100);
  const barPct = Math.min(100, Math.max(0, pct));
  const diff = a - t;
  const absDiffFmt = formatKpiValue(Math.abs(diff), isPercent);
  const targetFormatted = formatKpiValue(t, isPercent);

  if (pct >= 100) {
    return {
      hasTarget: true,
      pct,
      barPct,
      tone: 'emerald',
      targetFormatted,
      statusText: diff > 0 ? `${pct}% · Melampaui (+${absDiffFmt})` : '100% · Tercapai',
      hubText: diff > 0 ? `Target ${targetFormatted} · ${pct}% (+${absDiffFmt})` : `Target ${targetFormatted} · 100%`,
      textClass: 'text-emerald-700',
      barClass: 'bg-emerald-600',
    };
  }

  if (pct >= 75) {
    return {
      hasTarget: true,
      pct,
      barPct,
      tone: 'amber',
      targetFormatted,
      statusText: `${pct}% · Mendekati (-${absDiffFmt})`,
      hubText: `Target ${targetFormatted} · ${pct}% (-${absDiffFmt})`,
      textClass: 'text-amber-700',
      barClass: 'bg-[#7A2E4D]',
    };
  }

  return {
    hasTarget: true,
    pct,
    barPct,
    tone: 'rose',
    targetFormatted,
    statusText: `${pct}% · Kurang ${absDiffFmt}`,
    hubText: `Target ${targetFormatted} · ${pct}% (-${absDiffFmt})`,
    textClass: 'text-rose-700',
    barClass: 'bg-[#7A2E4D]',
  };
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

export function formatRelativeTimeID(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  const diffMs = Date.now() - d.getTime();
  if (diffMs < 60_000) return 'Baru saja';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return formatDateTimeID(dateStr);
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

export function getCampaignPlatforms(campaign) {
  if (!campaign) return [];
  if (Array.isArray(campaign.platforms) && campaign.platforms.length > 0) {
    return campaign.platforms;
  }
  const raw = String(campaign.platform || '').trim();
  if (!raw) return [];
  const seen = new Set();
  const out = [];
  for (const part of raw.split(/\s*(?:·|,|\||\+)\s*/)) {
    let val = part.trim();
    if (!val) continue;
    if (/^x(\s*\/\s*twitter)?$|^twitter$/i.test(val)) val = 'X';
    const key = val.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(val);
    }
  }
  return out;
}

export function formatPlatformLabel(p) {
  return p === 'X' ? 'X / Twitter' : p;
}

/**
 * Role-aware urgency ranking for collaborations.
 * Lower rank = MORE URGENT (appears at TOP).
 * Higher rank = Already uploaded / met target / completed (pushed to BOTTOM).
 */
export function getCollabUrgencyRank(col, viewerRole = 'INFLUENCER') {
  if (!col) return 99;
  const status = col.status;
  const isBrand = viewerRole === 'BRAND';
  const recipientType = viewerRole === 'AGENCY' ? 'AGENCY' : 'INFLUENCER';

  if (isBrand) {
    switch (status) {
      case 'CONTENT_SUBMITTED':
        return 1; // Urgent: Brand must review submitted content
      case 'TARGET_PROOF_SUBMITTED':
        return 2; // Urgent: Brand must verify & confirm KPI target proof
      case 'PENDING':
        return col.initiatedBy !== 'BRAND_INVITE' ? 3 : 5;
      case 'REVISION_REQUESTED':
        return 4; // Waiting on creator revision
      case 'ACTIVE':
        return 5; // Creator hasn't uploaded content yet
      case 'AWAITING_TARGET_PROOF':
        return 6; // Content already approved, chasing target KPI
      case 'COMPLETED':
        return 10; // Completed -> always at the very bottom
      default:
        return 11;
    }
  }

  // Influencer / Agency POV:
  // Urgent tasks requiring upload/revision/proof on TOP;
  // Already uploaded (CONTENT_SUBMITTED), target proof submitted (TARGET_PROOF_SUBMITTED), and COMPLETED at BOTTOM.
  switch (status) {
    case 'REVISION_REQUESTED':
      return 1; // Most urgent: Brand requested content revision
    case 'AWAITING_TARGET_PROOF':
      return col.targetRejectionNote ? 2 : 3; // Needs KPI proof upload (re-upload proof ranked higher)
    case 'ACTIVE':
      return 4; // Needs initial content upload
    case 'PENDING':
      return col.initiatedBy === 'BRAND_INVITE' ? 5 : 6;
    case 'CONTENT_SUBMITTED':
      return 8; // Content already uploaded -> bottom
    case 'TARGET_PROOF_SUBMITTED':
      return 9; // Target proof already submitted -> bottom
    case 'COMPLETED': {
      const hasClaimed = (col.payouts || []).some((p) => p.recipientType === recipientType);
      return hasClaimed ? 12 : 11; // Unclaimed reward above already-paid, both at very bottom
    }
    default:
      return 13;
  }
}

export function sortCollabsByUrgency(list = [], viewerRole = 'INFLUENCER') {
  return [...list].sort((a, b) => {
    const rankDiff = getCollabUrgencyRank(a, viewerRole) - getCollabUrgencyRank(b, viewerRole);
    if (rankDiff !== 0) return rankDiff;

    // For urgent creator work, closer deadline appears first
    const isUrgentCreatorTask =
      viewerRole !== 'BRAND' && ['REVISION_REQUESTED', 'AWAITING_TARGET_PROOF', 'ACTIVE'].includes(a.status);
    if (isUrgentCreatorTask && a.campaign?.deadline && b.campaign?.deadline) {
      const deadDiff = new Date(a.campaign.deadline).getTime() - new Date(b.campaign.deadline).getTime();
      if (deadDiff !== 0) return deadDiff;
    }

    return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
  });
}
