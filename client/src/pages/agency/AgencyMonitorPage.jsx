import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  X,
  Wallet,
  Receipt,
  AlertTriangle,
  UserPlus,
  Edit3,
  SlidersHorizontal,
  Users,
  Search,
  ChevronDown,
  Mail,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import {
  IN_PROGRESS_STATUSES,
  calculateAgencyFeePreview,
  formatAgencyFeeLabel,
  formatCompactNumber,
  formatRupiah,
  normalizeSearchText,
  sortCollabsByUrgency,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import { AgencyFeeModal, AgencyTalentModal } from '../../components/AgencyTalentModal';

function getAgencyProgressMeta(col) {
  switch (col.status) {
    case 'ACTIVE':
      return {
        pct: 20,
        hint: 'Tahap produksi — menunggu talent mengunggah konten',
        to: `/monitor/${col.id}?tab=konten`,
        label: 'Pantau Status Konten',
      };
    case 'REVISION_REQUESTED':
      return {
        pct: 35,
        hint: 'Brand meminta revisi — menunggu talent mengirim ulang konten',
        to: `/monitor/${col.id}?tab=konten`,
        label: 'Lihat Catatan Revisi',
      };
    case 'CONTENT_SUBMITTED':
      return {
        pct: 40,
        hint: 'Konten terkirim — menunggu review dari Brand',
        to: `/monitor/${col.id}?tab=konten`,
        label: 'Pantau Status Konten',
      };
    case 'AWAITING_TARGET_PROOF':
      return {
        pct: 65,
        hint: 'Konten disetujui — menunggu talent mengunggah bukti target KPI',
        to: `/monitor/${col.id}?tab=pencapaian`,
        label: 'Pantau Target KPI',
      };
    case 'TARGET_PROOF_SUBMITTED':
      return {
        pct: 85,
        hint: 'Bukti target terkirim — menunggu konfirmasi final Brand',
        to: `/monitor/${col.id}?tab=pencapaian`,
        label: 'Lihat Status Target',
      };
    case 'COMPLETED':
      return {
        pct: 100,
        hint: 'Target terkonfirmasi & selesai',
        to: `/monitor/${col.id}?tab=pencapaian`,
        label: 'Lihat Pencapaian',
      };
    default:
      return { pct: 20, hint: 'Menunggu persetujuan', to: `/monitor/${col.id}`, label: 'Lihat Detail' };
  }
}

export default function AgencyMonitorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const rawTab = searchParams.get('tab') || 'berjalan';
  const tab = ['roster', 'berjalan', 'pending', 'selesai'].includes(rawTab) ? rawTab : 'berjalan';
  const setTab = (t) => setSearchParams({ tab: t });

  const [collabs, setCollabs] = useState([]);
  const [talents, setTalents] = useState([]);
  const [sentInvites, setSentInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Filters
  const [selectedTalentId, setSelectedTalentId] = useState('ALL');
  const [rosterQuery, setRosterQuery] = useState('');
  const [invitesOpen, setInvitesOpen] = useState(false);

  // Modals
  const [talentModalOpen, setTalentModalOpen] = useState(false);
  const [feeModal, setFeeModal] = useState({ open: false, talent: null });

  const load = async () => {
    try {
      const [colRes, talRes, invRes] = await Promise.all([
        apiFetch('/collaborations'),
        apiFetch('/agency/talents'),
        apiFetch('/agency/invites'),
      ]);
      const invs = invRes.invites || [];
      setCollabs(colRes.collaborations || []);
      setTalents(talRes.talents || []);
      setSentInvites(invs);
      // Auto-expand invites accordion whenever there are pending invites awaiting response
      if (invs.some((i) => i.status === 'PENDING')) {
        setInvitesOpen(true);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRespondInvite = async (id, action) => {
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

  const filteredByTalent = useMemo(() => {
    if (selectedTalentId === 'ALL') return collabs;
    return collabs.filter((c) => String(c.influencerId) === String(selectedTalentId));
  }, [collabs, selectedTalentId]);

  const berjalan = useMemo(
    () => sortCollabsByUrgency(filteredByTalent.filter((c) => IN_PROGRESS_STATUSES.includes(c.status)), 'AGENCY'),
    [filteredByTalent]
  );
  const pending = useMemo(
    () => sortCollabsByUrgency(filteredByTalent.filter((c) => c.status === 'PENDING'), 'AGENCY'),
    [filteredByTalent]
  );
  const selesai = useMemo(
    () => sortCollabsByUrgency(filteredByTalent.filter((c) => c.status === 'COMPLETED'), 'AGENCY'),
    [filteredByTalent]
  );

  const currentCollabList = tab === 'pending' ? pending : tab === 'selesai' ? selesai : berjalan;

  const filteredRoster = useMemo(() => {
    const q = normalizeSearchText(rosterQuery);
    if (!q) return talents;
    return talents.filter((t) =>
      `${t.name || ''} ${t.username || ''} ${t.category || ''} ${t.city || ''}`.toLowerCase().includes(q)
    );
  }, [talents, rosterQuery]);

  const pendingInvitesCount = sentInvites.filter((i) => i.status === 'PENDING').length;

  const openTalentModal = () => {
    setTalentModalOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-[#30272D]">Monitor Agency</h1>
          <p className="text-sm text-[#695862]">
            Pantau kolaborasi berjalan dan kelola seluruh talent binaan agency.
          </p>
        </div>
        <button
          type="button"
          onClick={openTalentModal}
          className="ch-btn ch-btn-primary ch-btn-sm shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          + Undang Talent
        </button>
      </div>

      {/* Tinted Pill Rail 4 Tabs: Talent Roster | Berjalan | Pending | Selesai */}
      <div className="p-1.5 rounded-2xl bg-[#EFDBE0]/75 border border-[#E2B4BD]/60 flex gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { key: 'roster', label: `Talent Roster (${talents.length})` },
          { key: 'berjalan', label: `Berjalan (${berjalan.length})` },
          { key: 'pending', label: `Pending (${pending.length})` },
          { key: 'selesai', label: `Selesai (${selesai.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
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

      {loading ? (
        <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat monitor roster...</div>
      ) : tab === 'roster' ? (
        /* TAB: TALENT ROSTER */
        <div key="roster" className="space-y-4 animate-fade-up">
          {/* Top Collapsible Accordion: Undangan Menunggu Respons */}
          {sentInvites.length > 0 && (
            <div className="ch-card overflow-hidden">
              <button
                type="button"
                onClick={() => setInvitesOpen((v) => !v)}
                aria-expanded={invitesOpen}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FFFDFC] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Mail className="w-4 h-4 text-[#7A2E4D] shrink-0" />
                  <span className="font-extrabold text-sm text-[#30272D]">
                    Undangan Menunggu Respons ({pendingInvitesCount})
                  </span>
                  {pendingInvitesCount > 0 && (
                    <span className="w-2 h-2 rounded-full bg-[#7A2E4D] shrink-0" />
                  )}
                  <span className="hidden sm:inline text-xs text-[#695862]">
                    · Total {sentInvites.length} riwayat undangan
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#695862] shrink-0 transition-transform duration-200 ${
                    invitesOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div className="ch-accordion" data-open={invitesOpen ? 'true' : 'false'}>
                <div className="ch-accordion-inner">
                  <div className="px-5 pb-4 pt-1 border-t border-[#EFDBE0] divide-y divide-[#EFDBE0]">
                    {sentInvites.map((inv) => (
                      <div key={inv.id} className="py-2.5 flex items-center justify-between gap-3 text-sm flex-wrap">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {inv.influencer && (
                            <Avatar src={inv.influencer.avatarUrl} initials={inv.influencer.avatarInitials} name={inv.influencer.name} size="xs" seed={inv.influencer.id} />
                          )}
                          <div className="min-w-0">
                            <span className="font-bold text-[#30272D]">{inv.influencer?.name || 'Kreator'}</span>
                            {inv.influencer?.username && (
                              <span className="text-xs font-semibold text-[#7A2E4D] ml-1.5">
                                @{inv.influencer.username}
                              </span>
                            )}
                            <span className="text-xs text-[#695862] ml-2">· {formatAgencyFeeLabel(inv)}</span>
                          </div>
                        </div>
                        <StatusBadge status={inv.status} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Compact Roster Search */}
          {talents.length > 0 && (
            <div className="relative">
              <Search className="w-4 h-4 text-[#858585] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={rosterQuery}
                onChange={(e) => setRosterQuery(e.target.value)}
                placeholder="Cari talent di roster (nama, @username, niche)..."
                className="ch-input !py-2.5 pl-10 bg-white text-sm"
              />
            </div>
          )}

          {/* Airy Talent Roster Cards (Zero Boxitis) */}
          {talents.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Belum ada talent dalam roster"
              description="Undang kreator Independent terdaftar dari menu Discover atau melalui tombol Undang Talent."
              action={
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <Link to="/agency/discover?tab=talent" className="ch-btn ch-btn-secondary ch-btn-sm">
                    Cari Talent Independent
                  </Link>
                  <button
                    type="button"
                    onClick={openTalentModal}
                    className="ch-btn ch-btn-primary ch-btn-sm"
                  >
                    <UserPlus className="w-4 h-4" />
                    + Undang Talent
                  </button>
                </div>
              }
            />
          ) : filteredRoster.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Talent tidak ditemukan di roster"
              description="Coba kata kunci pencarian lain."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRoster.map((t, idx) => (
                <div
                  key={t.id}
                  style={{ '--stagger-i': Math.min(idx, 5) }}
                  className="ch-card ch-stagger p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Identity Row: Avatar with availability dot + Max 1 badge (Fee scheme) */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="relative shrink-0">
                          <Avatar src={t.avatarUrl} initials={t.avatarInitials} name={t.name} size="lg" seed={t.id} />
                          <span
                            title={t.isAvailable ? 'Tersedia' : 'Sibuk'}
                            className={`absolute bottom-0 right-0 w-3 h-3 rounded-full ring-2 ring-white ${
                              t.isAvailable ? 'bg-emerald-500' : 'bg-amber-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-extrabold text-[#30272D] truncate">{t.name}</h3>
                          <div className="text-xs font-bold text-[#7A2E4D]">@{t.username}</div>
                          <p className="text-xs text-[#695862] mt-0.5 truncate">
                            {t.category || 'Kreator'} · {t.city || 'Indonesia'}
                          </p>
                        </div>
                      </div>
                      <span className="ch-badge ch-badge-active text-[11px] shrink-0">
                        {formatAgencyFeeLabel(t)}
                      </span>
                    </div>

                    {/* Clean Single-Line Typographic Metrics (Zero Boxitis) */}
                    <p className="text-xs sm:text-sm font-bold text-[#30272D] tabular-nums pt-0.5">
                      {formatCompactNumber(t.stats?.totalFollowers || 0)} Followers{' '}
                      <span className="text-[#C87D87] mx-1">·</span>
                      {t.stats?.avgEr || 0}% ER{' '}
                      <span className="text-[#C87D87] mx-1">·</span>
                      {t.stats?.activeCount || 0} Aktif / {t.stats?.completedCount || 0} Selesai
                    </p>
                  </div>

                  {/* Roomy 2-Button Footer (responsive wrap on narrow mobile screens) */}
                  <div className="pt-3 border-t border-[#EFDBE0] grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
                    <Link
                      to={`/agency/talents/${t.id}`}
                      className="ch-btn ch-btn-secondary w-full !py-2.5 text-xs"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Kelola Profil & Rate Card
                    </Link>
                    <button
                      type="button"
                      onClick={() => setFeeModal({ open: true, talent: t })}
                      className="ch-btn ch-btn-soft w-full sm:w-auto !py-2.5 px-4 text-xs shrink-0"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Atur Fee
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* TABS: BERJALAN | PENDING | SELESAI */
        <div key={tab} className="space-y-3.5 animate-fade-up">
          {/* Per-Talent Filter Dropdown */}
          {talents.length > 0 && (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <label htmlFor="agency-talent-filter" className="text-xs font-bold text-[#695862]">
                  Filter Talent:
                </label>
                <select
                  id="agency-talent-filter"
                  value={selectedTalentId}
                  onChange={(e) => setSelectedTalentId(e.target.value)}
                  className="ch-select !py-1.5 !px-3.5 text-xs font-bold w-auto min-w-[180px] bg-white"
                >
                  <option value="ALL">Semua Talent ({talents.length})</option>
                  {talents.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} (@{t.username})
                    </option>
                  ))}
                </select>
              </div>
              {selectedTalentId !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedTalentId('ALL')}
                  className="text-xs font-bold text-[#7A2E4D] hover:underline"
                >
                  Tampilkan Semua
                </button>
              )}
            </div>
          )}

          {currentCollabList.length === 0 ? (
            <EmptyState
              title="Belum ada campaign pada tab ini"
              description={
                selectedTalentId !== 'ALL'
                  ? 'Talent yang dipilih belum memiliki kolaborasi pada kategori ini.'
                  : 'Rekomendasikan talent Anda ke campaign terbuka melalui menu Discover.'
              }
              action={
                <Link to="/agency/discover" className="ch-btn ch-btn-primary ch-btn-sm">
                  Jelajahi Campaign Brand
                </Link>
              }
            />
          ) : (
            <div className="space-y-3.5">
              {currentCollabList.map((col, idx) => {
                const agencyPayout = (col.payouts || []).find((p) => p.recipientType === 'AGENCY');
                const feeSource = agencyPayout
                  ? {
                      agencyFeeType: agencyPayout.agencyFeeType,
                      commissionPct: agencyPayout.agencyCommissionPct,
                      agencyFixedFee: agencyPayout.agencyFixedFee,
                    }
                  : {
                      agencyFeeType: col.agencyFeeType || col.influencer?.agencyFeeType || 'PERCENTAGE',
                      commissionPct: col.agencyCommissionPct || col.influencer?.defaultCommissionPct || 0,
                      agencyFixedFee: col.agencyFixedFee || col.influencer?.agencyFixedFee || 0,
                    };

                const feePreview = calculateAgencyFeePreview({
                  agreedReward: col.agreedReward,
                  isManaged: true,
                  ...feeSource,
                });
                const estFee = agencyPayout ? agencyPayout.netAmount : feePreview.agencyCommissionAmount;
                const brandNote = col.brandRevisionNote || col.revisionNote || '';
                const progressMeta = getAgencyProgressMeta(col);

                return (
                  <div
                    key={col.id}
                    style={{ '--stagger-i': Math.min(idx, 5) }}
                    className="ch-card ch-stagger p-5 space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          src={col.influencer?.avatarUrl}
                          initials={col.influencer?.avatarInitials || 'TR'}
                          name={col.influencer?.name}
                          size="md"
                          seed={col.influencer?.id || col.id}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#695862]">
                            {col.campaign?.brand?.name || 'Brand'} · {col.campaign?.platform || '-'}
                          </div>
                          <h3 className="font-extrabold text-[#30272D] truncate">
                            {col.campaign?.title || 'Campaign'}
                          </h3>
                          <p className="text-xs text-[#695862] mt-0.5 tabular-nums">
                            Talent: <strong className="text-[#30272D]">{col.influencer?.name || '-'}</strong> ·{' '}
                            <strong className="text-[#7A2E4D]">
                              {formatAgencyFeeLabel(feeSource)} ({formatRupiah(estFee)})
                            </strong>
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={col.status} contentStatus={col.contentStatus} />
                    </div>

                    {/* Visual Progress Bar on Berjalan Tab */}
                    {tab === 'berjalan' && (
                      <div className="space-y-1.5">
                        <div className="ch-progress-track">
                          <div className="ch-progress-fill" style={{ width: `${progressMeta.pct}%` }} />
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#695862] gap-2">
                          <span>{progressMeta.hint}</span>
                          <span className="font-bold text-[#30272D] tabular-nums shrink-0">{progressMeta.pct}%</span>
                        </div>
                      </div>
                    )}

                    {col.status === 'REVISION_REQUESTED' && brandNote && (
                      <div className="p-3.5 rounded-2xl bg-[#FFE4E6] border border-[#FECDD3] text-xs text-[#9F1239] space-y-1">
                        <div className="font-extrabold flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          Catatan Revisi dari Brand ({col.campaign?.brand?.name || 'Brand'}):
                        </div>
                        <p className="text-[#881337] leading-relaxed">{brandNote}</p>
                      </div>
                    )}

                    {col.status === 'AWAITING_TARGET_PROOF' && col.targetRejectionNote && (
                      <div className="p-3.5 rounded-2xl bg-[#FFE4E6] border border-[#FECDD3] text-xs text-[#9F1239] space-y-1">
                        <div className="font-extrabold flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          Bukti Target Diminta Ulang oleh Brand ({col.campaign?.brand?.name || 'Brand'}):
                        </div>
                        <p className="text-[#881337] leading-relaxed">{col.targetRejectionNote}</p>
                      </div>
                    )}

                    <div className="pt-3 border-t border-[#EFDBE0] flex items-center justify-between gap-2 flex-wrap">
                      <Link
                        to={progressMeta.to}
                        className="group text-xs font-bold text-[#7A2E4D] hover:underline inline-flex items-center gap-1"
                      >
                        {progressMeta.label}
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                      </Link>

                      {col.status === 'PENDING' && col.initiatedBy === 'BRAND_INVITE' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busyId === col.id}
                            onClick={() => handleRespondInvite(col.id, 'REJECT')}
                            className="ch-btn ch-btn-danger ch-btn-sm"
                          >
                            <X className="w-3.5 h-3.5" />
                            Tolak
                          </button>
                          <button
                            type="button"
                            disabled={busyId === col.id}
                            onClick={() => handleRespondInvite(col.id, 'ACCEPT')}
                            className="ch-btn ch-btn-primary ch-btn-sm"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Terima Undangan
                          </button>
                        </div>
                      )}

                      {col.status === 'COMPLETED' &&
                        (agencyPayout ? (
                          <Link to={`/payout/receipt/${agencyPayout.id}`} className="ch-btn ch-btn-secondary ch-btn-sm">
                            <Receipt className="w-3.5 h-3.5" />
                            Bukti Komisi
                          </Link>
                        ) : (
                          <Link to={`/payout/claim/${col.id}`} className="ch-btn ch-btn-berry ch-btn-sm">
                            <Wallet className="w-3.5 h-3.5" />
                            Klaim Komisi
                          </Link>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <AgencyTalentModal
        open={talentModalOpen}
        onClose={() => setTalentModalOpen(false)}
        sentInvites={sentInvites}
        onSuccess={load}
      />

      <AgencyFeeModal
        open={feeModal.open}
        onClose={() => setFeeModal({ open: false, talent: null })}
        talent={feeModal.talent}
        onSaved={load}
      />
    </div>
  );
}
