import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Compass,
  BarChart3,
  Wallet,
  Sparkles,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';
import {
  IN_PROGRESS_STATUSES,
  formatAgencyFeeLabel,
  formatRupiah,
  formatRupiahShort,
  formatDateID,
  getRoleLabel,
  isInfluencerUser,
  isManagedUser,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import StatusBadge from '../../components/StatusBadge';

function getUrgencyRank(col) {
  if (col.status === 'REVISION_REQUESTED' || col.contentStatus === 'REVISION_REQUESTED') return 0;
  if (col.status === 'TARGET_PROOF_SUBMITTED') return 1;
  if (col.status === 'PENDING') return 2;
  if (col.status === 'CONTENT_SUBMITTED') return 3;
  if (col.status === 'AWAITING_TARGET_PROOF') return 4;
  if (col.status === 'ACTIVE') return 5;
  if (col.status === 'COMPLETED') return 6;
  return 7;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [campaigns, setCampaigns] = useState([]);
  const [collabs, setCollabs] = useState([]);
  const [payoutData, setPayoutData] = useState(null);
  const [talents, setTalents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const reqs = [apiFetch('/campaigns'), apiFetch('/collaborations')];
        if (user.role !== 'BRAND') reqs.push(apiFetch('/payouts'));
        if (user.role === 'AGENCY') reqs.push(apiFetch('/agency/talents'));

        const results = await Promise.all(reqs);
        if (!active) return;
        setCampaigns(results[0].campaigns || []);
        setCollabs(results[1].collaborations || []);
        if (user.role !== 'BRAND') setPayoutData(results[2]);
        if (user.role === 'AGENCY') setTalents(results[3]?.talents || []);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user.role]);

  const pendingCount = collabs.filter((c) => c.status === 'PENDING').length;
  const activeCount = collabs.filter((c) => IN_PROGRESS_STATUSES.includes(c.status)).length;
  const completedCount = collabs.filter((c) => c.status === 'COMPLETED').length;
  const needReviewCount = collabs.filter(
    (c) => c.status === 'CONTENT_SUBMITTED' || c.status === 'TARGET_PROOF_SUBMITTED'
  ).length;
  const needRevisionCount = collabs.filter((c) => c.status === 'REVISION_REQUESTED').length;

  const isBrand = user.role === 'BRAND';
  const isAgency = user.role === 'AGENCY';
  const isInfluencer = isInfluencerUser(user);
  const isManaged = isManagedUser(user);

  const availableClaimAmount = payoutData?.summary?.availableToClaim || 0;
  const activeNeedsAttention = (isBrand && needReviewCount > 0) || (!isBrand && needRevisionCount > 0);

  const sortedRecentCollabs = [...collabs]
    .sort((a, b) => {
      const rankDiff = getUrgencyRank(a) - getUrgencyRank(b);
      if (rankDiff !== 0) return rankDiff;
      return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
    })
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Greeting Hero Card — Single Primary CTA */}
      <div className="ch-hero-plum p-5 sm:p-6 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[#F7D6D0]/10 pointer-events-none" />
        <div className="absolute right-12 bottom-2 w-24 h-24 rounded-full bg-[#E2B4BD]/10 pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar initials={user.avatarInitials} size="lg" seed={user.id} className="ring-2 ring-[#F7D6D0]/40" />
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F7D6D0]">
                <Sparkles className="w-3.5 h-3.5" />
                {getRoleLabel(user)}
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 truncate">Halo, {user.name}!</h1>
              <p className="text-sm text-[#EFDBE0] mt-0.5 line-clamp-1">
                {isBrand
                  ? 'Kelola campaign, temukan kreator terbaik, dan pantau pencapaian secara real-time.'
                  : isAgency
                  ? `Kelola ${talents.length} talent dalam roster, ajukan rekomendasi, dan pantau komisi agency.`
                  : isManaged && user.agency
                  ? `Terhubung dengan ${user.agency.name} · ${formatAgencyFeeLabel(user)}.`
                  : 'Temukan campaign terbaru dari brand ternama dan klaim reward Anda secara transparan.'}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {isBrand && (
              <Link to="/brand/campaigns/new" className="ch-btn ch-btn-soft w-full sm:w-auto">
                <Plus className="w-4 h-4" />
                Buat Campaign
              </Link>
            )}
            {isInfluencer && (
              <Link to="/influencer/discover" className="ch-btn ch-btn-soft w-full sm:w-auto">
                <Compass className="w-4 h-4" />
                Cari Campaign
              </Link>
            )}
            {isAgency && (
              <Link to="/agency/discover" className="ch-btn ch-btn-soft w-full sm:w-auto">
                <Compass className="w-4 h-4" />
                Eksplor Campaign
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Compact Action-Oriented 4 KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          style={{ '--stagger-i': 0 }}
          className={`ch-card ch-stagger p-3.5 sm:p-4 ${
            !loading && pendingCount > 0 ? '!border-[#E2B4BD] !bg-[#FFF9FA]' : ''
          }`}
        >
          <div className="flex items-center justify-between text-[#695862] text-xs font-bold">
            <span className="inline-flex items-center gap-1.5">
              {!loading && pendingCount > 0 && (
                <span className="relative flex w-2 h-2">
                  <span className="absolute inset-0 rounded-full bg-[#92400E] animate-soft-ping" />
                  <span className="relative w-2 h-2 rounded-full bg-[#92400E]" />
                </span>
              )}
              Menunggu (Pending)
            </span>
            <Clock className="w-4 h-4 text-[#92400E]" />
          </div>
          <div className="text-2xl font-extrabold text-[#30272D] mt-1.5">{loading ? '…' : pendingCount}</div>
          <div className="text-[11px] text-[#695862] mt-0.5">Undangan & pengajuan</div>
        </div>

        <div
          style={{ '--stagger-i': 1 }}
          className={`ch-card ch-stagger p-3.5 sm:p-4 ${
            !loading && activeNeedsAttention ? '!border-[#E2B4BD] !bg-[#FFF9FA]' : ''
          }`}
        >
          <div className="flex items-center justify-between text-[#695862] text-xs font-bold">
            <span className="inline-flex items-center gap-1.5">
              {!loading && activeNeedsAttention && (
                <span className="relative flex w-2 h-2">
                  <span className="absolute inset-0 rounded-full bg-[#9F1239] animate-soft-ping" />
                  <span className="relative w-2 h-2 rounded-full bg-[#9F1239]" />
                </span>
              )}
              Campaign Berjalan
            </span>
            <BarChart3 className="w-4 h-4 text-[#7A2E4D]" />
          </div>
          <div className="text-2xl font-extrabold text-[#30272D] mt-1.5">{loading ? '…' : activeCount}</div>
          <div className="text-[11px] text-[#695862] mt-0.5">
            {isBrand && needReviewCount > 0
              ? `${needReviewCount} konten menunggu review`
              : needRevisionCount > 0
              ? `${needRevisionCount} perlu revisi`
              : 'Sedang dieksekusi'}
          </div>
        </div>

        <div style={{ '--stagger-i': 2 }} className="ch-card ch-stagger p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-[#695862] text-xs font-bold">
            <span>Kolaborasi Selesai</span>
            <CheckCircle2 className="w-4 h-4 text-[#166534]" />
          </div>
          <div className="text-2xl font-extrabold text-[#30272D] mt-1.5">{loading ? '…' : completedCount}</div>
          <div className="text-[11px] text-[#695862] mt-0.5">Target & konten disetujui</div>
        </div>

        {isBrand ? (
          <div style={{ '--stagger-i': 3 }} className="ch-card ch-stagger p-3.5 sm:p-4">
            <div className="flex items-center justify-between text-[#695862] text-xs font-bold">
              <span>Total Campaign</span>
              <Sparkles className="w-4 h-4 text-[#7A2E4D]" />
            </div>
            <div className="text-2xl font-extrabold text-[#30272D] mt-1.5">{loading ? '…' : campaigns.length}</div>
            <div className="text-[11px] text-[#695862] mt-0.5">
              {campaigns.filter((c) => c.visibility === 'PUBLIC').length} Public ·{' '}
              {campaigns.filter((c) => c.visibility === 'PRIVATE').length} Private
            </div>
          </div>
        ) : (
          <div
            style={{ '--stagger-i': 3 }}
            className={`ch-card ch-stagger p-3.5 sm:p-4 ${
              !loading && availableClaimAmount > 0 ? '!border-[#F0C2BA] !bg-[#F7D6D0]/35' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[#695862] text-xs font-bold">
              <span className="inline-flex items-center gap-1.5">
                {!loading && availableClaimAmount > 0 && (
                  <span className="relative flex w-2 h-2">
                    <span className="absolute inset-0 rounded-full bg-[#7A2E4D] animate-soft-ping" />
                    <span className="relative w-2 h-2 rounded-full bg-[#7A2E4D]" />
                  </span>
                )}
                {isAgency ? 'Komisi Siap Cair' : 'Saldo Siap Klaim'}
              </span>
              <Wallet className="w-4 h-4 text-[#7A2E4D]" />
            </div>
            <div className="text-2xl font-extrabold text-[#30272D] mt-1.5">
              {loading ? '…' : formatRupiahShort(availableClaimAmount)}
            </div>
            <div className="text-[11px] text-[#695862] mt-0.5">
              {payoutData?.readyToClaim?.length || 0} reward siap dicairkan
            </div>
          </div>
        )}
      </div>

      {/* Conditional Attention Banners */}
      {!isBrand && payoutData?.readyToClaim?.length > 0 && (
        <div className="ch-panel-peach p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
          <div className="flex items-start gap-3">
            <div className="relative w-10 h-10 rounded-2xl bg-[#30272D] text-[#F7D6D0] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 flex w-2.5 h-2.5">
                <span className="absolute inset-0 rounded-full bg-[#7A2E4D] animate-soft-ping" />
                <span className="relative w-2.5 h-2.5 rounded-full bg-[#7A2E4D]" />
              </span>
            </div>
            <div>
              <h3 className="font-extrabold text-[#30272D]">
                {payoutData.readyToClaim.length} {isAgency ? 'Komisi Agency' : 'Reward Campaign'} Siap Diklaim!
              </h3>
              <p className="text-xs text-[#4A4A4A] mt-0.5">
                Total bersih tersedia sebesar <strong>{formatRupiah(availableClaimAmount)}</strong>.
              </p>
            </div>
          </div>
          <Link
            to={`/payout/claim/${payoutData.readyToClaim[0].collaborationId}`}
            className="group ch-btn ch-btn-berry ch-btn-sm shrink-0"
          >
            Klaim Sekarang
            <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
          </Link>
        </div>
      )}

      {needRevisionCount > 0 && !isBrand && (
        <div className="p-4 rounded-2xl bg-[#FFE4E6] border border-[#FECDD3] flex items-center justify-between gap-3 flex-wrap animate-fade-up">
          <div className="flex items-center gap-2.5 text-[#9F1239]">
            <span className="relative flex w-2.5 h-2.5 shrink-0">
              <span className="absolute inset-0 rounded-full bg-[#9F1239] animate-soft-ping" />
              <span className="relative w-2.5 h-2.5 rounded-full bg-[#9F1239]" />
            </span>
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="text-sm font-bold">
              Ada {needRevisionCount} konten campaign yang memerlukan revisi dari Brand.
            </span>
          </div>
          <Link
            to={isAgency ? '/agency/monitor' : '/influencer/monitor'}
            className="ch-btn ch-btn-danger ch-btn-sm"
          >
            Lihat Revisi
          </Link>
        </div>
      )}

      {/* Recent Collaborations — Urgency-Sorted, Max 4 Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[#30272D]">Aktivitas Kolaborasi Terbaru</h2>
          <Link
            to={isBrand ? '/brand/monitor' : isAgency ? '/agency/monitor' : '/influencer/monitor'}
            className="group text-xs font-bold text-[#7A2E4D] hover:underline flex items-center gap-1"
          >
            Lihat Semua <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
          </Link>
        </div>

        {loading ? (
          <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat aktivitas terbaru...</div>
        ) : sortedRecentCollabs.length === 0 ? (
          <div className="ch-card p-8 text-center text-sm text-[#695862]">
            Belum ada kolaborasi aktif. Mulai dengan menjelajahi menu Discover!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {sortedRecentCollabs.map((col, idx) => (
              <Link
                key={col.id}
                to={`/monitor/${col.id}`}
                style={{ '--stagger-i': Math.min(idx, 5) }}
                className="group ch-card ch-card-interactive ch-stagger p-5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {!isBrand && (
                        <>
                          <span className="text-xs font-bold text-[#695862]">{col.campaign.brand.name}</span>
                          <span className="text-[#E2B4BD]">•</span>
                        </>
                      )}
                      <span className="text-xs font-semibold text-[#695862]">{col.campaign.platform}</span>
                    </div>
                    <h3 className="font-extrabold text-[#30272D] line-clamp-1">{col.campaign.title}</h3>
                    <p className="text-xs text-[#695862] mt-1">
                      Talent: <strong className="text-[#30272D]">{col.influencer.name}</strong>
                      {col.agency ? ` · ${col.agency.name}` : ' · Independent'}
                    </p>
                  </div>
                  <StatusBadge status={col.status} contentStatus={col.contentStatus} />
                </div>

                <div className="pt-3 border-t border-[#EFDBE0] flex items-center justify-between text-xs">
                  <span className="font-extrabold text-[#30272D]">{formatRupiah(col.agreedReward)}</span>
                  <span className="text-[#695862] flex items-center gap-1">
                    Tenggat {formatDateID(col.campaign.deadline)} · Detail{' '}
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
