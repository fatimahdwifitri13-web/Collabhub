import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Edit3,
  Check,
  X,
  ArrowRight,
  Lock,
  Layers,
  Copy,
  UserPlus,
  Search,
  MoreHorizontal,
  Power,
  KeyRound,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import {
  IN_PROGRESS_STATUSES,
  formatCampaignPrice,
  formatCampaignPriceShort,
  formatCompactNumber,
  formatDateID,
  formatRupiah,
  formatRupiahShort,
  getCampaignPricingTag,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';

function getProgressMeta(col) {
  switch (col.status) {
    case 'ACTIVE':
      return { pct: 20, hint: 'Menunggu kreator mengirim draft konten', tab: 'konten', action: 'Lihat Detail' };
    case 'REVISION_REQUESTED':
      return { pct: 35, hint: 'Menunggu unggahan revisi dari kreator', tab: 'konten', action: 'Pantau Revisi' };
    case 'CONTENT_SUBMITTED':
      return { pct: 40, hint: 'Konten terkirim — siap direview Brand!', tab: 'konten', action: 'Review Konten' };
    case 'AWAITING_TARGET_PROOF':
      return { pct: 65, hint: 'Konten disetujui — menunggu bukti target KPI kreator', tab: 'pencapaian', action: 'Lihat Progres' };
    case 'TARGET_PROOF_SUBMITTED':
      return { pct: 85, hint: 'Bukti target terkirim — siap dikonfirmasi Brand!', tab: 'pencapaian', action: 'Konfirmasi Bukti Target' };
    case 'COMPLETED':
      return { pct: 100, hint: 'Target terkonfirmasi & selesai', tab: 'pencapaian', action: 'Lihat Pencapaian' };
    default:
      return { pct: 20, hint: 'Sedang diproses', tab: 'detail', action: 'Lihat Detail' };
  }
}

export default function BrandMonitorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const rawTab = searchParams.get('tab') || 'berjalan';
  const tab = ['pending', 'berjalan', 'selesai', 'campaigns'].includes(rawTab) ? rawTab : 'berjalan';
  const setTab = (t) => setSearchParams({ tab: t });

  const [collabs, setCollabs] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Filters
  const [selectedCampaignId, setSelectedCampaignId] = useState('ALL');
  const [onlyActionNeeded, setOnlyActionNeeded] = useState(false);

  // Overflow menu (•••) for Kelola Campaign cards
  const [openMenuId, setOpenMenuId] = useState(null);
  const menuContainerRef = useRef(null);

  // Unified Private Access & Invite Modal (Copy Link + Batch Invite in 1 place)
  const [privateModal, setPrivateModal] = useState({ open: false, campaign: null });
  const [copiedLink, setCopiedLink] = useState(false);
  const [creators, setCreators] = useState([]);
  const [loadingCreators, setLoadingCreators] = useState(false);
  const [creatorQuery, setCreatorQuery] = useState('');
  const [selectedCreatorIds, setSelectedCreatorIds] = useState([]);
  const [sendingInvites, setSendingInvites] = useState(false);

  const load = async () => {
    try {
      const [colRes, campRes] = await Promise.all([apiFetch('/collaborations'), apiFetch('/campaigns')]);
      setCollabs(colRes.collaborations || []);
      setCampaigns(campRes.campaigns || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!openMenuId) return;
    const handleOutside = (e) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target)) {
        setOpenMenuId(null);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openMenuId]);

  const handleRespond = async (id, action) => {
    setBusyId(id);
    try {
      const res = await apiFetch(`/collaborations/${id}/respond`, {
        method: 'POST',
        body: { action },
      });
      showToast(res.message);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleCampaignStatus = async (camp) => {
    setOpenMenuId(null);
    try {
      const next = camp.status === 'OPEN' ? 'CLOSED' : 'OPEN';
      const res = await apiFetch(`/campaigns/${camp.id}`, {
        method: 'PUT',
        body: { status: next },
      });
      showToast(res.message);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCopyPrivateLink = async (camp, showInlineCheck = false) => {
    if (!camp?.inviteToken) {
      showToast('Tautan undangan belum tersedia. Buka Edit Campaign untuk membuatnya.', 'error');
      return;
    }
    const url = `${window.location.origin}/campaigns/invite/${camp.inviteToken}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Tautan undangan campaign berhasil disalin!');
      if (showInlineCheck) {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      showToast(`Tautan undangan: ${url}`);
    }
  };

  const openPrivateAccessModal = async (camp) => {
    setPrivateModal({ open: true, campaign: camp });
    setCopiedLink(false);
    setSelectedCreatorIds([]);
    setCreatorQuery('');
    setLoadingCreators(true);
    try {
      const res = await apiFetch('/users/creators');
      setCreators(res.creators || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingCreators(false);
    }
  };

  const toggleCreatorSelection = (creatorId) => {
    setSelectedCreatorIds((prev) =>
      prev.includes(creatorId) ? prev.filter((id) => id !== creatorId) : [...prev, creatorId]
    );
  };

  const handleSendBatchInvites = async () => {
    if (!privateModal.campaign || selectedCreatorIds.length === 0) return;
    setSendingInvites(true);
    try {
      const res = await apiFetch(`/campaigns/${privateModal.campaign.id}/invitations/batch`, {
        method: 'POST',
        body: { influencerIds: selectedCreatorIds },
      });
      showToast(res.message);
      setPrivateModal({ open: false, campaign: null });
      setSelectedCreatorIds([]);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingInvites(false);
    }
  };

  // Counts (global for summary strip shortcuts & tab counts)
  const allPending = collabs.filter((c) => c.status === 'PENDING');
  const allActive = collabs.filter((c) => IN_PROGRESS_STATUSES.includes(c.status));
  const allCompleted = collabs.filter((c) => c.status === 'COMPLETED');
  const needReviewOrTargetCount = allActive.filter((c) =>
    ['CONTENT_SUBMITTED', 'TARGET_PROOF_SUBMITTED'].includes(c.status)
  ).length;
  const openCampaignCount = campaigns.filter((c) => c.status === 'OPEN').length;

  const campaignCollabCountMap = useMemo(() => {
    const map = {};
    for (const camp of campaigns) {
      map[camp.id] = camp.collaborationCount ?? 0;
    }
    return map;
  }, [campaigns]);

  // Filtered lists for Pending / Berjalan / Selesai
  const filterByCampaign = (list) => {
    if (selectedCampaignId === 'ALL') return list;
    return list.filter((c) => String(c.campaignId) === String(selectedCampaignId));
  };

  const pendingList = useMemo(() => filterByCampaign(allPending), [collabs, selectedCampaignId]);
  const activeList = useMemo(() => {
    const base = filterByCampaign(allActive);
    if (!onlyActionNeeded) return base;
    return base.filter((c) => ['CONTENT_SUBMITTED', 'TARGET_PROOF_SUBMITTED'].includes(c.status));
  }, [collabs, selectedCampaignId, onlyActionNeeded]);
  const completedList = useMemo(() => filterByCampaign(allCompleted), [collabs, selectedCampaignId]);

  const filteredCreators = creators.filter((cr) => {
    const q = creatorQuery.trim().replace(/^@+/, '').toLowerCase();
    if (!q) return true;
    return `${cr.name} ${cr.username || ''} ${cr.category || ''} ${cr.agency?.name || ''}`
      .toLowerCase()
      .includes(q);
  });

  const privateInviteUrl = privateModal.campaign?.inviteToken
    ? `${window.location.origin}/campaigns/invite/${privateModal.campaign.inviteToken}`
    : '';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-[#30272D]">Monitor Campaign</h1>
          <p className="text-sm text-[#695862]">
            Setujui pengajuan kreator, pantau review & target KPI, dan kelola seluruh campaign Anda.
          </p>
        </div>
        <Link to="/brand/campaigns/new" className="ch-btn ch-btn-primary ch-btn-sm shrink-0">
          <Plus className="w-4 h-4" />
          Buat Campaign
        </Link>
      </div>

      {/* Actionable Clickable Summary Strip (3 Quick Shortcuts) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => {
            setOnlyActionNeeded(false);
            setTab('pending');
          }}
          className={`ch-card p-3.5 sm:p-4 text-left transition-colors duration-150 active:scale-[0.98] ${
            tab === 'pending'
              ? '!border-[#30272D] !bg-[#FFF9FA]'
              : 'hover:!border-[#3D2430]/35 hover:!bg-[#FFFDFC]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold text-[#695862] truncate">Perlu Persetujuan</span>
            {allPending.length > 0 && <span className="w-2 h-2 rounded-full bg-[#92400E] shrink-0" />}
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#30272D] mt-1 tabular-nums">
            {allPending.length}
          </div>
          <div className="text-[10px] sm:text-[11px] font-semibold text-[#7A2E4D] mt-0.5 truncate">
            Buka Pending →
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setOnlyActionNeeded(true);
            setTab('berjalan');
          }}
          className={`ch-card p-3.5 sm:p-4 text-left transition-colors duration-150 active:scale-[0.98] ${
            tab === 'berjalan' && onlyActionNeeded
              ? '!border-[#30272D] !bg-[#FFF9FA]'
              : 'hover:!border-[#3D2430]/35 hover:!bg-[#FFFDFC]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold text-[#695862] truncate">Butuh Review / Target</span>
            {needReviewOrTargetCount > 0 && <span className="w-2 h-2 rounded-full bg-[#7A2E4D] shrink-0" />}
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#30272D] mt-1 tabular-nums">
            {needReviewOrTargetCount}
          </div>
          <div className="text-[10px] sm:text-[11px] font-semibold text-[#7A2E4D] mt-0.5 truncate">
            Filter Berjalan →
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setOnlyActionNeeded(false);
            setTab('campaigns');
          }}
          className={`ch-card p-3.5 sm:p-4 text-left transition-colors duration-150 active:scale-[0.98] ${
            tab === 'campaigns'
              ? '!border-[#30272D] !bg-[#FFF9FA]'
              : 'hover:!border-[#3D2430]/35 hover:!bg-[#FFFDFC]'
          }`}
        >
          <div className="text-[11px] sm:text-xs font-bold text-[#695862] truncate">Campaign Aktif</div>
          <div className="text-xl sm:text-2xl font-extrabold text-[#30272D] mt-1 tabular-nums">
            {openCampaignCount}
          </div>
          <div className="text-[10px] sm:text-[11px] font-semibold text-[#7A2E4D] mt-0.5 truncate">
            Kelola Campaign →
          </div>
        </button>
      </div>

      {/* Unified Tinted Pill Rail 4 Tabs */}
      <div className="p-1.5 rounded-2xl bg-[#EFDBE0]/75 border border-[#E2B4BD]/60 flex gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { key: 'pending', label: `Pending (${allPending.length})` },
          { key: 'berjalan', label: `Berjalan (${allActive.length})` },
          { key: 'selesai', label: `Selesai (${allCompleted.length})` },
          { key: 'campaigns', label: `Kelola Campaign (${campaigns.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              if (t.key !== 'berjalan') setOnlyActionNeeded(false);
              setTab(t.key);
            }}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all duration-150 active:scale-[0.98] ${
              tab === t.key
                ? 'bg-[#30272D] text-white'
                : 'text-[#5D4C56] hover:bg-white/60 hover:text-[#30272D]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Per-Campaign Filter Bar on Pending / Berjalan / Selesai */}
      {tab !== 'campaigns' && campaigns.length > 0 && (
        <div className="flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <label htmlFor="brand-campaign-filter" className="text-xs font-bold text-[#695862]">
              Campaign:
            </label>
            <select
              id="brand-campaign-filter"
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="ch-select !py-1.5 !px-3.5 text-xs font-bold w-auto min-w-[200px] max-w-[300px] bg-white"
            >
              <option value="ALL">Semua Campaign ({campaigns.length})</option>
              {campaigns.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  {camp.title}
                </option>
              ))}
            </select>

            {tab === 'berjalan' && onlyActionNeeded && (
              <button
                type="button"
                onClick={() => setOnlyActionNeeded(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#30272D] text-white text-xs font-bold hover:bg-[#4A3844]"
              >
                <span>Butuh Tindakan Brand</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {selectedCampaignId !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedCampaignId('ALL')}
              className="text-xs font-bold text-[#7A2E4D] hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat data monitor...</div>
      ) : (
        <div key={tab} className="animate-fade-up">
          {tab === 'pending' ? (
            pendingList.length === 0 ? (
              <EmptyState
                title="Tidak ada kolaborasi Pending"
                description={
                  selectedCampaignId !== 'ALL'
                    ? 'Tidak ada pengajuan Pending untuk campaign yang dipilih.'
                    : 'Pengajuan baru dari kreator, rekomendasi agency, serta undangan yang Anda kirim akan muncul di sini.'
                }
              />
            ) : (
              <div className="space-y-3.5">
                {pendingList.map((col, idx) => {
                  const isIncoming = col.initiatedBy !== 'BRAND_INVITE';
                  const proposed = col.proposedReward || col.agreedReward;
                  const hasDiff = col.pricingDiffStatus && col.pricingDiffStatus !== 'MATCH';

                  return (
                    <div
                      key={col.id}
                      style={{ '--stagger-i': Math.min(idx, 5) }}
                      className="ch-card ch-stagger p-5 space-y-3.5"
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3">
                          <Avatar initials={col.influencer.avatarInitials} size="md" seed={col.influencer.id} />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <Link
                                to={`/creators/${col.influencer.id}`}
                                className="font-extrabold text-[#30272D] hover:underline"
                              >
                                {col.influencer.name}
                              </Link>
                              <span className="ch-badge ch-badge-neutral text-[11px]">
                                {col.initiatedBy === 'AGENCY_RECOMMEND'
                                  ? `Rekomendasi ${col.agency?.name}`
                                  : col.initiatedBy === 'BRAND_INVITE'
                                  ? 'Undangan Anda'
                                  : 'Pengajuan Mandiri'}
                              </span>
                            </div>
                            <p className="text-xs text-[#695862] mt-0.5">
                              Campaign: <strong className="text-[#30272D]">{col.campaign.title}</strong>
                            </p>
                          </div>
                        </div>
                        <div className="text-right space-y-1">
                          <div className="font-extrabold text-sm text-[#30272D] tabular-nums">
                            {formatRupiah(proposed)}
                          </div>
                          <StatusBadge status="PENDING" />
                        </div>
                      </div>

                      {(hasDiff || col.negotiationNote) && (
                        <div
                          className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                            col.pricingDiffStatus === 'HIGHER'
                              ? 'bg-[#FFF7ED] border-[#FDBA74]'
                              : col.pricingDiffStatus === 'LOWER'
                              ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                              : 'bg-[#FAF0F2] border-[#EFDBE0]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-3 flex-wrap tabular-nums">
                              <span className="text-[#695862]">
                                Anggaran: <strong className="text-[#30272D]">{formatCampaignPrice(col.campaign)}</strong>
                              </span>
                              <span className="text-[#695862]">
                                Diajukan Kreator: <strong className="text-[#7A2E4D]">{formatRupiah(proposed)}</strong>
                              </span>
                            </div>
                            {col.pricingDiffStatus === 'HIGHER' && (
                              <span className="ch-badge ch-badge-pending text-[10px]">Penawaran Di Atas Anggaran</span>
                            )}
                            {col.pricingDiffStatus === 'LOWER' && (
                              <span className="ch-badge ch-badge-active text-[10px]">Di Bawah Anggaran</span>
                            )}
                          </div>
                          {col.negotiationNote && (
                            <p className="text-[#30272D] bg-white/80 rounded-xl p-2.5 border border-[#EFDBE0]">
                              <strong>Catatan Negosiasi:</strong> {col.negotiationNote}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="pt-3 border-t border-[#EFDBE0] flex items-center justify-between gap-2 flex-wrap">
                        <Link
                          to={`/monitor/${col.id}`}
                          className="group text-xs font-bold text-[#7A2E4D] hover:underline inline-flex items-center gap-1"
                        >
                          Lihat Detail Kolaborasi{' '}
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                        </Link>
                        {isIncoming ? (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busyId === col.id}
                              onClick={() => handleRespond(col.id, 'REJECT')}
                              className="ch-btn ch-btn-danger ch-btn-sm"
                            >
                              <X className="w-3.5 h-3.5" />
                              Tolak
                            </button>
                            <button
                              type="button"
                              disabled={busyId === col.id}
                              onClick={() => handleRespond(col.id, 'ACCEPT')}
                              className="ch-btn ch-btn-primary ch-btn-sm"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {hasDiff ? `Terima (${formatRupiahShort(proposed)})` : 'Terima'}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-[#92400E]">Menunggu respons dari kreator</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : tab === 'berjalan' ? (
            activeList.length === 0 ? (
              <EmptyState
                title={onlyActionNeeded ? 'Tidak ada kiriman yang menunggu tindakan' : 'Belum ada kolaborasi berjalan'}
                description={
                  onlyActionNeeded
                    ? 'Semua konten dan bukti target KPI yang masuk sudah Anda tinjau.'
                    : 'Setujui pengajuan kreator pada tab Pending atau undang kreator dari Temukan Talent.'
                }
                action={
                  onlyActionNeeded ? (
                    <button
                      type="button"
                      onClick={() => setOnlyActionNeeded(false)}
                      className="ch-btn ch-btn-secondary ch-btn-sm"
                    >
                      Tampilkan Semua Berjalan ({allActive.length})
                    </button>
                  ) : null
                }
              />
            ) : (
              <div className="space-y-3.5">
                {activeList.map((col, idx) => {
                  const meta = getProgressMeta(col);
                  const totalOnCamp = campaignCollabCountMap[col.campaignId] || 1;
                  const needsBrandAction = ['CONTENT_SUBMITTED', 'TARGET_PROOF_SUBMITTED'].includes(col.status);

                  return (
                    <div
                      key={col.id}
                      style={{ '--stagger-i': Math.min(idx, 5) }}
                      className={`ch-card ch-stagger p-5 space-y-3 ${
                        needsBrandAction ? '!border-[#C87D87]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="min-w-0 space-y-1">
                          {/* Direct Content Hub Shortcut right on the Campaign identity line */}
                          <div className="flex items-center gap-2 text-xs text-[#695862] flex-wrap">
                            <span>{col.campaign.platform}</span>
                            <span>•</span>
                            <Link
                              to={`/brand/campaigns/${col.campaignId}/content`}
                              className="font-bold text-[#7A2E4D] hover:underline inline-flex items-center gap-1"
                            >
                              {col.campaign.title} · Semua Kreator ({totalOnCamp}) →
                            </Link>
                          </div>

                          <div className="flex items-center gap-2.5 pt-0.5">
                            <Avatar initials={col.influencer.avatarInitials} size="sm" seed={col.influencer.id} />
                            <div className="min-w-0">
                              <div className="font-extrabold text-[#30272D] truncate">{col.influencer.name}</div>
                              <div className="text-xs text-[#695862] tabular-nums">
                                {col.agency ? col.agency.name : 'Independent'} ·{' '}
                                <strong className="text-[#30272D]">{formatRupiah(col.agreedReward)}</strong>
                              </div>
                            </div>
                          </div>
                        </div>
                        <StatusBadge status={col.status} contentStatus={col.contentStatus} />
                      </div>

                      <div className="ch-progress-track">
                        <div className="ch-progress-fill" style={{ width: `${meta.pct}%` }} />
                      </div>

                      <div className="flex items-center justify-between text-xs text-[#695862] gap-2 flex-wrap">
                        <span>{meta.hint}</span>
                        <Link
                          to={`/monitor/${col.id}?tab=${meta.tab}`}
                          className="group font-bold text-[#30272D] hover:text-[#7A2E4D] inline-flex items-center gap-1"
                        >
                          {meta.action}{' '}
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : tab === 'selesai' ? (
            completedList.length === 0 ? (
              <EmptyState
                title="Belum ada kolaborasi selesai"
                description="Kolaborasi yang telah dikonfirmasi pencapaian target KPI-nya akan tampil di sini."
              />
            ) : (
              <div className="space-y-3.5">
                {completedList.map((col, idx) => {
                  const paid = (col.payouts || []).some((p) => p.recipientType === 'INFLUENCER');
                  return (
                    <Link
                      key={col.id}
                      to={`/monitor/${col.id}?tab=pencapaian`}
                      style={{ '--stagger-i': Math.min(idx, 5) }}
                      className="block ch-card ch-card-interactive ch-stagger p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-extrabold text-[#30272D]">{col.campaign.title}</h3>
                          <p className="text-xs text-[#695862] mt-0.5 tabular-nums">
                            {col.influencer.name} · {(col.achievedViews || col.views || 0).toLocaleString('id-ID')} views · ER{' '}
                            {col.achievedEr}%
                          </p>
                        </div>
                        <StatusBadge status="COMPLETED" contentStatus="APPROVED" />
                      </div>
                      <div className="pt-3 border-t border-[#EFDBE0] flex items-center justify-between text-xs">
                        <span className="font-extrabold text-[#30272D] tabular-nums">
                          {formatRupiah(col.agreedReward)}
                        </span>
                        <span className={`font-bold ${paid ? 'text-[#166534]' : 'text-[#92400E]'}`}>
                          {paid ? 'Reward sudah diklaim kreator ✓' : 'Reward siap diklaim kreator'}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )
          ) : (
            /* KELOLA CAMPAIGN — STREAMLINED (Max 2 badges, 1 metadata line, max 2 buttons + ••• overflow menu) */
            <div className="space-y-3.5" ref={menuContainerRef}>
              {campaigns.length === 0 ? (
                <EmptyState
                  title="Belum ada campaign dibuat"
                  description="Buat campaign pertama Anda untuk mulai berkolaborasi dengan kreator."
                  action={
                    <Link to="/brand/campaigns/new" className="ch-btn ch-btn-primary ch-btn-sm">
                      <Plus className="w-4 h-4" />
                      Buat Campaign Baru
                    </Link>
                  }
                />
              ) : (
                campaigns.map((camp, idx) => {
                  const isPrivate = camp.visibility === 'PRIVATE';
                  const menuOpen = openMenuId === camp.id;

                  return (
                    <div
                      key={camp.id}
                      style={{ '--stagger-i': Math.min(idx, 5) }}
                      className="ch-card ch-stagger p-5 space-y-3.5 relative"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0">
                          {/* Max 2 Badges: StatusBadge + optional Private */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <StatusBadge status={camp.status} />
                            {isPrivate && (
                              <span className="ch-badge ch-badge-neutral inline-flex items-center gap-1">
                                <Lock className="w-3 h-3" />
                                Private
                              </span>
                            )}
                          </div>

                          <h3 className="font-extrabold text-base text-[#30272D] leading-snug">{camp.title}</h3>

                          {/* 1 Clean Metadata Line with middots */}
                          <p className="text-xs text-[#695862] tabular-nums">
                            {camp.platform} · {camp.category} · {getCampaignPricingTag(camp)} (
                            <strong className="text-[#30272D]">{formatCampaignPriceShort(camp)}</strong>) · Tenggat{' '}
                            {formatDateID(camp.deadline)}
                          </p>
                        </div>

                        {/* Top-Right Overflow Menu (•••) */}
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={() => setOpenMenuId(menuOpen ? null : camp.id)}
                            aria-expanded={menuOpen}
                            aria-haspopup="menu"
                            aria-label={`Opsi lainnya untuk ${camp.title}`}
                            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
                              menuOpen
                                ? 'bg-[#FAF0F2] border-[#30272D] text-[#30272D]'
                                : 'bg-white border-[#EFDBE0] text-[#695862] hover:border-[#3D2430]/35 hover:text-[#30272D]'
                            }`}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {menuOpen && (
                            <div
                              role="menu"
                              className="absolute right-0 mt-1.5 w-52 rounded-2xl bg-white border border-[#EFDBE0] shadow-md py-1.5 z-30 animate-dropdown-in origin-top-right"
                            >
                              <Link
                                to={`/brand/campaigns/${camp.id}/edit`}
                                role="menuitem"
                                onClick={() => setOpenMenuId(null)}
                                className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-[#30272D] hover:bg-[#FAF0F2]"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#7A2E4D]" />
                                Edit Campaign
                              </Link>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleCopyPrivateLink(camp, false);
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-[#30272D] hover:bg-[#FAF0F2]"
                              >
                                <Copy className="w-3.5 h-3.5 text-[#7A2E4D]" />
                                Salin Link Undangan
                              </button>

                              <div className="my-1 border-t border-[#EFDBE0]" />

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleToggleCampaignStatus(camp)}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-[#9F1239] hover:bg-[#FFE4E6]/60"
                              >
                                <Power className="w-3.5 h-3.5" />
                                {camp.status === 'OPEN' ? 'Tutup Campaign' : 'Buka Kembali Campaign'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bottom Action Row: Pusat Konten + Bagikan & Undang (available for ALL campaigns!) */}
                      <div className="pt-3 border-t border-[#EFDBE0] flex items-center gap-2.5 flex-wrap">
                        <Link
                          to={`/brand/campaigns/${camp.id}/content`}
                          className="ch-btn ch-btn-primary ch-btn-sm"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          Pusat Konten Kreator ({camp.collaborationCount || 0})
                        </Link>

                        <button
                          type="button"
                          onClick={() => openPrivateAccessModal(camp)}
                          className="ch-btn ch-btn-soft ch-btn-sm"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          {isPrivate ? 'Akses & Undang Privat' : 'Bagikan & Undang'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* Unified Modal: Bagikan Link & Undang Talent (Works for BOTH Public & Private campaigns) */}
      <Modal
        open={privateModal.open}
        onClose={() => setPrivateModal({ open: false, campaign: null })}
        title={
          privateModal.campaign?.visibility === 'PRIVATE'
            ? 'Akses & Undang Campaign Privat'
            : 'Bagikan Link & Undang Talent'
        }
        subtitle={
          privateModal.campaign
            ? `Bagikan tautan undangan atau undang talent langsung ke "${privateModal.campaign.title}".`
            : ''
        }
        maxWidth="max-w-lg"
      >
        {privateModal.campaign && (
          <div className="space-y-5">
            {/* Section 1: Campaign Invite Link */}
            <div className="p-4 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#695862]">
                  {privateModal.campaign.visibility === 'PRIVATE'
                    ? 'Tautan Undangan Privat'
                    : 'Tautan Undangan Campaign'}
                </span>
                <span className="ch-badge ch-badge-neutral text-[10px]">
                  {privateModal.campaign.inviteLinkActive !== false ? 'Tautan Aktif' : 'Nonaktif'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={privateInviteUrl || 'Tautan belum tersedia'}
                  className="ch-input !py-2 text-xs font-mono !bg-white flex-1"
                />
                <button
                  type="button"
                  onClick={() => handleCopyPrivateLink(privateModal.campaign, true)}
                  className={`ch-btn ch-btn-sm shrink-0 ${
                    copiedLink ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]' : 'ch-btn-primary'
                  }`}
                >
                  {copiedLink ? (
                    <span className="inline-flex items-center gap-1.5 animate-pop-in">
                      <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5" aria-hidden="true">
                        <path
                          d="M5 13l4.5 4.5L19 7.5"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="animate-check-draw"
                        />
                      </svg>
                      Tersalin
                    </span>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Salin Link
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Section 2: Multi-Select Batch Invite */}
            <div className="space-y-3">
              <div className="text-xs font-extrabold uppercase tracking-wide text-[#695862]">
                Undang Talent Secara Langsung
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#695862] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={creatorQuery}
                  onChange={(e) => setCreatorQuery(e.target.value)}
                  placeholder="Cari nama kreator, @username, atau agency..."
                  className="ch-input !py-2.5 pl-10 text-sm"
                />
              </div>

              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {loadingCreators ? (
                  <div className="p-4 text-center text-xs text-[#695862]">Memuat daftar kreator...</div>
                ) : filteredCreators.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#695862]">Tidak ada kreator ditemukan.</div>
                ) : (
                  filteredCreators.map((cr) => {
                    const checked = selectedCreatorIds.includes(cr.id);
                    return (
                      <label
                        key={cr.id}
                        className={`flex items-center justify-between gap-3 p-3 rounded-2xl border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#FAF0F2] border-[#30272D]'
                            : 'bg-white border-[#EFDBE0] hover:border-[#C87D87]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCreatorSelection(cr.id)}
                            className="w-4 h-4 accent-[#30272D] shrink-0"
                          />
                          <Avatar initials={cr.avatarInitials} size="sm" seed={cr.id} />
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-[#30272D] truncate">
                              {cr.name}{' '}
                              {cr.username && (
                                <span className="text-xs font-semibold text-[#7A2E4D]">@{cr.username}</span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#695862] truncate tabular-nums">
                              {cr.category || 'Kreator'} ·{' '}
                              {formatCompactNumber(cr.stats?.totalFollowers || cr.creatorStats?.totalFollowers || 0)} Followers ·{' '}
                              {cr.agency ? cr.agency.name : 'Independent'}
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFDBE0]">
                <span className="text-xs font-bold text-[#695862]">
                  {selectedCreatorIds.length} kreator dipilih
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPrivateModal({ open: false, campaign: null })}
                    className="ch-btn ch-btn-secondary ch-btn-sm"
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    disabled={sendingInvites || selectedCreatorIds.length === 0}
                    onClick={handleSendBatchInvites}
                    className="ch-btn ch-btn-primary ch-btn-sm"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    {sendingInvites ? 'Mengirim...' : `Kirim Undangan (${selectedCreatorIds.length})`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
