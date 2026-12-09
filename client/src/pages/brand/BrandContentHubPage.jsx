import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Search,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Target,
  Film,
  Clock,
  Lock,
  Edit3,
  RotateCcw,
  Image as ImageIcon,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import {
  evaluateKpiMetric,
  formatCampaignKpiSummary,
  formatCampaignPriceShort,
  formatDateID,
  formatKpiValue,
  formatRupiah,
  getCampaignPricingTag,
  getCollabUrgencyRank,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';

// Streamlined 5 Clear Status Pills (Eliminates 7-pill clutter & double filtering)
const STATUS_PILLS = [
  { key: 'ALL', label: 'Semua', match: () => true },
  {
    key: 'CONTENT',
    label: 'Review Konten',
    match: (c) => ['CONTENT_SUBMITTED', 'REVISION_REQUESTED'].includes(c.status),
  },
  {
    key: 'TARGET',
    label: 'Konfirmasi Target',
    match: (c) => ['TARGET_PROOF_SUBMITTED', 'AWAITING_TARGET_PROOF'].includes(c.status),
  },
  {
    key: 'NOT_SUBMITTED',
    label: 'Belum Kirim',
    match: (c) => c.status === 'ACTIVE',
  },
  {
    key: 'COMPLETED',
    label: 'Selesai',
    match: (c) => c.status === 'COMPLETED',
  },
];

function getCreatorStageProgress(status) {
  switch (status) {
    case 'PENDING':
      return { pct: 10, label: 'Menunggu persetujuan awal' };
    case 'ACTIVE':
      return { pct: 25, label: 'Tahap 1/4 · Menunggu unggahan konten' };
    case 'REVISION_REQUESTED':
      return { pct: 35, label: 'Tahap 2/4 · Menunggu revisi konten' };
    case 'CONTENT_SUBMITTED':
      return { pct: 50, label: 'Tahap 2/4 · Konten siap direview Brand' };
    case 'AWAITING_TARGET_PROOF':
      return { pct: 70, label: 'Tahap 3/4 · Konten disetujui, mengejar target KPI' };
    case 'TARGET_PROOF_SUBMITTED':
      return { pct: 85, label: 'Tahap 4/4 · Bukti target siap dikonfirmasi' };
    case 'COMPLETED':
      return { pct: 100, label: 'Selesai · Konten & target KPI terkonfirmasi' };
    default:
      return { pct: 10, label: 'Sedang diproses' };
  }
}

export default function BrandContentHubPage() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [campaign, setCampaign] = useState(null);
  const [summary, setSummary] = useState({
    totalCreators: 0,
    needContentReview: 0,
    needTargetConfirm: 0,
    completed: 0,
  });
  const [collaborations, setCollaborations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [creatorType, setCreatorType] = useState('ALL'); // ALL | INDEPENDENT | MANAGEMENT
  const [sortBy, setSortBy] = useState('ACTION_FIRST'); // ACTION_FIRST | LATEST

  // Inline action states
  const [busyId, setBusyId] = useState(null);
  const [revModal, setRevModal] = useState({ open: false, collab: null });
  const [revNote, setRevNote] = useState('');
  const [rejectProofModal, setRejectProofModal] = useState({ open: false, collab: null });
  const [rejectProofNote, setRejectProofNote] = useState('');
  const [previewImage, setPreviewImage] = useState('');

  const load = async () => {
    try {
      const res = await apiFetch(`/campaigns/${id}/content-hub`);
      setCampaign(res.campaign);
      setSummary(res.summary || {});
      setCollaborations(res.collaborations || []);
    } catch (err) {
      showToast(err.message, 'error');
      setCampaign(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleApproveContent = async (collab) => {
    setBusyId(collab.id);
    try {
      const res = await apiFetch(`/collaborations/${collab.id}/approve-content`, {
        method: 'POST',
        body: {},
      });
      showToast(res.message);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitRevision = async (e) => {
    e.preventDefault();
    if (!revModal.collab) return;
    setBusyId(revModal.collab.id);
    try {
      const res = await apiFetch(`/collaborations/${revModal.collab.id}/request-revision`, {
        method: 'POST',
        body: { brandRevisionNote: revNote },
      });
      showToast(res.message);
      setRevModal({ open: false, collab: null });
      setRevNote('');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmTarget = async (collab) => {
    setBusyId(collab.id);
    try {
      const res = await apiFetch(`/collaborations/${collab.id}/confirm-target`, {
        method: 'POST',
        body: {},
      });
      showToast(res.message);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectTargetProof = async (e) => {
    e.preventDefault();
    if (!rejectProofModal.collab) return;
    setBusyId(rejectProofModal.collab.id);
    try {
      const res = await apiFetch(`/collaborations/${rejectProofModal.collab.id}/reject-target-proof`, {
        method: 'POST',
        body: { targetRejectionNote: rejectProofNote },
      });
      showToast(res.message);
      setRejectProofModal({ open: false, collab: null });
      setRejectProofNote('');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const pillCounts = useMemo(() => {
    const counts = {};
    for (const pill of STATUS_PILLS) {
      counts[pill.key] = collaborations.filter(pill.match).length;
    }
    return counts;
  }, [collaborations]);

  const filteredList = useMemo(() => {
    const q = search.trim().replace(/^@+/, '').toLowerCase();
    const activePill = STATUS_PILLS.find((p) => p.key === statusFilter) || STATUS_PILLS[0];

    return collaborations
      .filter((col) => {
        if (!activePill.match(col)) return false;
        const isManaged = Boolean(col.agency || col.agencyId);
        if (creatorType === 'INDEPENDENT' && isManaged) return false;
        if (creatorType === 'MANAGEMENT' && !isManaged) return false;
        if (q) {
          const hay = `${col.influencer?.name || ''} ${col.influencer?.username || ''} ${col.agency?.name || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Always push COMPLETED collaborations to the bottom
        const aDone = a.status === 'COMPLETED' ? 1 : 0;
        const bDone = b.status === 'COMPLETED' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;

        if (sortBy === 'ACTION_FIRST') {
          const pa = getCollabUrgencyRank(a, 'BRAND');
          const pb = getCollabUrgencyRank(b, 'BRAND');
          if (pa !== pb) return pa - pb;
        }
        return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
      });
  }, [collaborations, statusFilter, creatorType, search, sortBy]);

  if (loading) {
    return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat pusat konten kreator...</div>;
  }

  if (!campaign) {
    return (
      <EmptyState
        title="Campaign tidak ditemukan"
        description="Pastikan Anda mengakses campaign milik akun Brand Anda."
        action={
          <Link to="/brand/monitor?tab=campaigns" className="ch-btn ch-btn-primary ch-btn-sm">
            Kembali ke Monitor Campaign
          </Link>
        }
      />
    );
  }

  const targetViews = Math.max(campaign.targetViews || 1, 1);
  const needReviewCount = summary.needContentReview ?? 0;
  const needTargetCount = summary.needTargetConfirm ?? 0;

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link to="/brand/monitor?tab=berjalan" className="group ch-btn ch-btn-secondary ch-btn-sm">
          <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
          Monitor Campaign
        </Link>
        <Link to={`/brand/campaigns/${campaign.id}/edit`} className="ch-btn ch-btn-secondary ch-btn-sm">
          <Edit3 className="w-3.5 h-3.5" />
          Edit Campaign
        </Link>
      </div>

      {/* Campaign Header + 4 Pure Metric Indicators (Non-clickable, no double filtering) */}
      <div className="ch-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={campaign.status} />
              {campaign.visibility === 'PRIVATE' && (
                <span className="ch-badge ch-badge-neutral inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  Private
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#30272D]">{campaign.title}</h1>
            <p className="text-xs text-[#695862] tabular-nums">
              {campaign.platform} · {campaign.category} · {getCampaignPricingTag(campaign)} (
              <strong className="text-[#30272D]">{formatCampaignPriceShort(campaign)}</strong>) ·{' '}
              <strong className="text-[#30272D]">{formatCampaignKpiSummary(campaign)}</strong> · Tenggat{' '}
              {formatDateID(campaign.deadline)}
            </p>
          </div>
        </div>

        {/* 4 Pure Metric Indicators (Non-clickable) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          <div className="px-4 py-3 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0]">
            <div className="text-[11px] font-bold text-[#695862]">Total Kreator</div>
            <div className="text-xl font-extrabold text-[#30272D] mt-0.5 tabular-nums">
              {summary.totalCreators ?? collaborations.length}
            </div>
          </div>

          <div className="px-4 py-3 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0]">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-[#695862]">Perlu Review Konten</span>
              {needReviewCount > 0 && <span className="w-2 h-2 rounded-full bg-[#7A2E4D] shrink-0" />}
            </div>
            <div className="text-xl font-extrabold text-[#30272D] mt-0.5 tabular-nums">{needReviewCount}</div>
          </div>

          <div className="px-4 py-3 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0]">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-[#695862]">Perlu Konfirmasi Target</span>
              {needTargetCount > 0 && <span className="w-2 h-2 rounded-full bg-[#7A2E4D] shrink-0" />}
            </div>
            <div className="text-xl font-extrabold text-[#30272D] mt-0.5 tabular-nums">{needTargetCount}</div>
          </div>

          <div className="px-4 py-3 rounded-2xl bg-[#DCFCE7]/50 border border-[#BBF7D0]">
            <div className="text-[11px] font-bold text-[#166534]">Selesai</div>
            <div className="text-xl font-extrabold text-[#166534] mt-0.5 tabular-nums">
              {summary.completed ?? 0}
            </div>
          </div>
        </div>
      </div>

      {/* Single Clean 2-Row Tinted Pill Rail Filter Bar */}
      <div className="rounded-2xl bg-[#EFDBE0]/75 border border-[#E2B4BD]/60 p-2.5 space-y-2.5">
        {/* Row 1: Search + Creator Type + Sort */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-[#695862] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama kreator, @username, atau agency..."
              className="ch-input pl-10 !bg-white !py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={creatorType}
              onChange={(e) => setCreatorType(e.target.value)}
              className="ch-select !bg-white !py-2 text-xs font-bold"
              aria-label="Filter tipe kreator"
            >
              <option value="ALL">Semua Tipe</option>
              <option value="INDEPENDENT">Independent</option>
              <option value="MANAGEMENT">Management</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="ch-select !bg-white !py-2 text-xs font-bold"
              aria-label="Urutkan daftar konten"
            >
              <option value="ACTION_FIRST">Butuh Tindakan Dulu</option>
              <option value="LATEST">Terbaru Diperbarui</option>
            </select>
          </div>
        </div>

        {/* Row 2: 5 Clear Status Pills */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {STATUS_PILLS.map((pill) => {
            const active = statusFilter === pill.key;
            const count = pillCounts[pill.key] || 0;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setStatusFilter(pill.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-150 active:scale-[0.97] ${
                  active
                    ? 'bg-[#30272D] text-white'
                    : 'bg-white/85 text-[#5D4C56] hover:bg-white hover:text-[#30272D]'
                }`}
              >
                {pill.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Creator Content Cards (De-cluttered, zero boxitis) */}
      {filteredList.length === 0 ? (
        <EmptyState
          icon={Film}
          title="Tidak ada kreator yang sesuai filter"
          description="Ubah filter status, tipe kreator, atau kata kunci pencarian untuk melihat daftar kolaborasi lainnya."
          action={
            statusFilter !== 'ALL' || search || creatorType !== 'ALL' ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setCreatorType('ALL');
                  setSearch('');
                }}
                className="ch-btn ch-btn-secondary ch-btn-sm"
              >
                Reset Filter
              </button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3.5">
          {filteredList.map((col, idx) => {
            const isBusy = busyId === col.id;
            const isManaged = Boolean(col.agency || col.agencyId);
            const brandNote = col.brandRevisionNote || col.revisionNote || '';
            const actualViews = col.achievedViews || col.views || 0;
            const actualLikes = col.achievedLikes || col.likes || 0;
            const actualComments = col.achievedComments || col.comments || 0;
            const viewPct = Math.min(100, Math.round((actualViews / targetViews) * 100));
            const needsAction = ['CONTENT_SUBMITTED', 'TARGET_PROOF_SUBMITTED'].includes(col.status);
            const stageProgress = getCreatorStageProgress(col.status);
            const detailHref = `/monitor/${col.id}${
              ['AWAITING_TARGET_PROOF', 'TARGET_PROOF_SUBMITTED', 'COMPLETED'].includes(col.status)
                ? '?tab=pencapaian'
                : '?tab=konten'
            }`;

            return (
              <div
                key={col.id}
                style={{ '--stagger-i': Math.min(idx, 5) }}
                className={`ch-card ch-stagger p-5 space-y-3.5 ${
                  needsAction ? '!border-[#C87D87]' : ''
                }`}
              >
                {/* Header Row: Identity + StatusBadge ONLY (no duplicate heavy button) */}
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={col.influencer.avatarUrl} initials={col.influencer.avatarInitials} name={col.influencer.name} size="md" seed={col.influencer.id} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          to={`/creators/${col.influencer.id}`}
                          className="font-extrabold text-[#30272D] hover:underline"
                        >
                          {col.influencer.name}
                        </Link>
                        <span className="text-xs text-[#695862]">
                          {isManaged ? col.agency?.name || 'Management' : 'Independent'}
                        </span>
                      </div>
                      <div className="text-xs text-[#695862] mt-0.5 flex items-center gap-2 flex-wrap tabular-nums">
                        <span>
                          Kontrak <strong className="text-[#30272D]">{formatRupiah(col.agreedReward)}</strong>
                        </span>
                        <span>·</span>
                        <span>{formatDateID(col.updatedAt)}</span>
                        <span>·</span>
                        <Link
                          to={detailHref}
                          className="group font-bold text-[#7A2E4D] hover:underline inline-flex items-center gap-0.5"
                        >
                          Detail Kolaborasi
                          <ArrowRight className="w-3 h-3 transition-transform duration-150 group-hover:translate-x-0.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={col.status} contentStatus={col.contentStatus} />
                </div>

                {/* Per-Creator Stage Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
                    <span
                      className={
                        col.status === 'COMPLETED'
                          ? 'text-[#166534]'
                          : needsAction
                          ? 'text-[#7A2E4D]'
                          : 'text-[#695862]'
                      }
                    >
                      {stageProgress.label}
                    </span>
                    <span className={col.status === 'COMPLETED' ? 'text-[#166534]' : 'text-[#30272D]'}>
                      {stageProgress.pct}%
                    </span>
                  </div>
                  <div className="ch-progress-track">
                    <div
                      className={`ch-progress-fill ${col.status === 'COMPLETED' ? '!bg-[#166534]' : ''}`}
                      style={{ width: `${stageProgress.pct}%` }}
                    />
                  </div>
                </div>

                {/* Compact Submitted Content Line */}
                {col.contentUrl ? (
                  <div className="p-3.5 rounded-2xl bg-[#FAF0F2] space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#695862]">
                        Tautan Konten
                      </span>
                      <a
                        href={col.contentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#7A2E4D] hover:underline break-all"
                      >
                        {col.contentUrl}
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </div>
                    {col.contentCaption && (
                      <p className="text-xs sm:text-sm text-[#30272D] leading-relaxed whitespace-pre-line border-t border-[#EFDBE0] pt-2">
                        {col.contentCaption}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-[#695862] flex items-center gap-2 py-1">
                    <Clock className="w-4 h-4 text-[#7A2E4D] shrink-0" />
                    {col.status === 'PENDING'
                      ? 'Kolaborasi masih berstatus Pending (menunggu persetujuan awal).'
                      : 'Kreator belum mengunggah tautan draft atau publikasi konten.'}
                  </div>
                )}

                {/* Separated Brand Revision Note */}
                {col.status === 'REVISION_REQUESTED' && brandNote && (
                  <div className="p-3.5 rounded-2xl bg-[#FFE4E6] border border-[#FECDD3] space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#9F1239]">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Catatan Revisi dari Brand ({campaign.brand?.name || 'Brand'})
                    </div>
                    <p className="text-xs text-[#881337] leading-relaxed">{brandNote}</p>
                  </div>
                )}

                {/* Awaiting Target Proof Notice */}
                {col.status === 'AWAITING_TARGET_PROOF' && (
                  <div className="p-3.5 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1E40AF]">
                      <Target className="w-3.5 h-3.5 shrink-0" />
                      Konten Disetujui · Menunggu Bukti Target ({formatCampaignKpiSummary(campaign, { prefix: '' })})
                    </div>
                    {col.targetRejectionNote && (
                      <p className="text-xs text-[#9F1239] pt-1">
                        <strong>Permintaan Bukti Ulang:</strong> {col.targetRejectionNote}
                      </p>
                    )}
                  </div>
                )}

                {/* Clean 4-Column Typographic KPI Strip with Integrated Micro Target Line */}
                {['TARGET_PROOF_SUBMITTED', 'COMPLETED'].includes(col.status) && (() => {
                  const viewsEval = evaluateKpiMetric(actualViews, campaign.targetViews);
                  const likesEval = evaluateKpiMetric(actualLikes, campaign.targetLikes);
                  const commentsEval = evaluateKpiMetric(actualComments, campaign.targetComments);
                  const erEval = evaluateKpiMetric(col.achievedEr, campaign.targetEr, { isPercent: true });

                  return (
                    <div className="pt-2 border-t border-[#EFDBE0] space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                        <div>
                          <div className="text-[11px] font-bold text-[#695862]">Views</div>
                          <div className="text-base font-extrabold text-[#30272D]">
                            {formatKpiValue(actualViews)}
                          </div>
                          <div className={`text-[11px] font-semibold mt-0.5 ${viewsEval.textClass}`}>
                            {viewsEval.hubText}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-[#695862]">Likes</div>
                          <div className="text-base font-extrabold text-[#30272D]">
                            {formatKpiValue(actualLikes)}
                          </div>
                          <div className={`text-[11px] font-semibold mt-0.5 ${likesEval.textClass}`}>
                            {likesEval.hubText}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-[#695862]">Komentar</div>
                          <div className="text-base font-extrabold text-[#30272D]">
                            {formatKpiValue(actualComments)}
                          </div>
                          <div className={`text-[11px] font-semibold mt-0.5 ${commentsEval.textClass}`}>
                            {commentsEval.hubText}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-[#695862]">ER Tercapai</div>
                          <div className="text-base font-extrabold text-[#7A2E4D]">
                            {formatKpiValue(col.achievedEr, true)}
                          </div>
                          <div className={`text-[11px] font-semibold mt-0.5 ${erEval.textClass}`}>
                            {erEval.hubText}
                          </div>
                        </div>
                      </div>

                      {campaign.targetViews > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-bold text-[#695862] tabular-nums">
                            <span>Pencapaian Target Views</span>
                            <span className="text-[#30272D]">
                              {actualViews.toLocaleString('id-ID')} / {campaign.targetViews.toLocaleString('id-ID')} ({viewPct}%)
                            </span>
                          </div>
                          <div className="ch-progress-track">
                            <div
                              className={`ch-progress-fill ${viewsEval.pct >= 100 ? '!bg-emerald-600' : ''}`}
                              style={{ width: `${viewPct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {(col.targetProofUrl || col.targetProofImage || col.targetProofNote) && (
                        <div className="flex items-center justify-between gap-3 flex-wrap text-xs">
                          <div className="space-y-0.5 min-w-0">
                            {col.targetProofUrl && (
                              <a
                                href={col.targetProofUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-[#7A2E4D] hover:underline break-all"
                              >
                                Buka Tautan Bukti Insight
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              </a>
                            )}
                            {col.targetProofNote && (
                              <p className="text-[#4A4A4A]">
                                <strong>Catatan:</strong> {col.targetProofNote}
                              </p>
                            )}
                          </div>

                          {col.targetProofImage && (
                            <button
                              type="button"
                              onClick={() => setPreviewImage(col.targetProofImage)}
                              className="ch-btn ch-btn-secondary ch-btn-sm shrink-0"
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                              Lihat Screenshot
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Action Bar — Shown ONLY on cards waiting for Brand decision */}
                {col.status === 'CONTENT_SUBMITTED' && (
                  <div className="pt-3 border-t border-[#EFDBE0] flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setRevNote('');
                        setRevModal({ open: true, collab: col });
                      }}
                      className="ch-btn ch-btn-danger flex-1"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      Minta Revisi
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApproveContent(col)}
                      className="ch-btn ch-btn-primary flex-1"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {isBusy ? 'Memproses...' : 'Setujui Konten (Lanjut ke Tahap Target)'}
                    </button>
                  </div>
                )}

                {col.status === 'TARGET_PROOF_SUBMITTED' && (
                  <div className="pt-3 border-t border-[#EFDBE0] flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectProofNote('');
                        setRejectProofModal({ open: true, collab: col });
                      }}
                      className="ch-btn ch-btn-danger flex-1"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Minta Bukti Ulang
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleConfirmTarget(col)}
                      className="ch-btn ch-btn-primary flex-1"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {isBusy ? 'Mengonfirmasi...' : 'Konfirmasi Target Tercapai & Selesaikan'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Minta Revisi Konten */}
      <Modal
        open={revModal.open}
        onClose={() => setRevModal({ open: false, collab: null })}
        title="Minta Revisi Konten"
        subtitle={
          revModal.collab
            ? `Berikan catatan revisi untuk ${revModal.collab.influencer.name}. Catatan tersimpan terpisah dari caption kreator.`
            : ''
        }
      >
        <form onSubmit={handleSubmitRevision} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
              Catatan Revisi dari Brand (Wajib)
            </label>
            <textarea
              rows={4}
              required
              value={revNote}
              onChange={(e) => setRevNote(e.target.value)}
              placeholder="Contoh: Mohon tambah shot tekstur produk di detik ke-5 dan cantumkan kode promo di caption."
              className="ch-textarea"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRevModal({ open: false, collab: null })}
              className="ch-btn ch-btn-secondary"
            >
              Batal
            </button>
            <button type="submit" disabled={Boolean(busyId)} className="ch-btn ch-btn-danger">
              {busyId ? 'Mengirim...' : 'Kirim Permintaan Revisi'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Minta Bukti Target Ulang */}
      <Modal
        open={rejectProofModal.open}
        onClose={() => setRejectProofModal({ open: false, collab: null })}
        title="Minta Bukti Target Ulang"
        subtitle={
          rejectProofModal.collab
            ? `Jelaskan hal yang belum sesuai pada bukti pencapaian ${rejectProofModal.collab.influencer.name}.`
            : ''
        }
      >
        <form onSubmit={handleRejectTargetProof} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
              Catatan Penolakan Bukti Target (Wajib)
            </label>
            <textarea
              rows={4}
              required
              value={rejectProofNote}
              onChange={(e) => setRejectProofNote(e.target.value)}
              placeholder="Contoh: Mohon lampirkan screenshot insight yang menampilkan tanggal dan total views secara utuh."
              className="ch-textarea"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectProofModal({ open: false, collab: null })}
              className="ch-btn ch-btn-secondary"
            >
              Batal
            </button>
            <button type="submit" disabled={Boolean(busyId)} className="ch-btn ch-btn-danger">
              {busyId ? 'Mengirim...' : 'Minta Bukti Ulang'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Screenshot Preview */}
      <Modal
        open={Boolean(previewImage)}
        onClose={() => setPreviewImage('')}
        title="Screenshot Bukti Insight KPI"
      >
        {previewImage && (
          <img
            src={previewImage}
            alt="Bukti Insight KPI"
            className="w-full max-h-[65vh] object-contain rounded-2xl border border-[#EFDBE0]"
          />
        )}
      </Modal>
    </div>
  );
}
