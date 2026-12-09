import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, X, ArrowRight, Wallet, Receipt, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { IN_PROGRESS_STATUSES, formatDateID, formatRupiah, sortCollabsByUrgency } from '../../lib/format';
import Avatar from '../../components/Avatar';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';

function getCreatorActionLink(col) {
  switch (col.status) {
    case 'ACTIVE':
      return { to: `/monitor/${col.id}?tab=konten`, label: 'Kirim Konten Sekarang' };
    case 'CONTENT_SUBMITTED':
      return { to: `/monitor/${col.id}?tab=konten`, label: 'Pantau Review Brand' };
    case 'REVISION_REQUESTED':
      return { to: `/monitor/${col.id}?tab=konten`, label: 'Perbaiki & Kirim Ulang Konten' };
    case 'AWAITING_TARGET_PROOF':
      return { to: `/monitor/${col.id}?tab=pencapaian`, label: 'Kirim Bukti Target KPI' };
    case 'TARGET_PROOF_SUBMITTED':
      return { to: `/monitor/${col.id}?tab=pencapaian`, label: 'Menunggu Konfirmasi Target Brand' };
    case 'COMPLETED':
      return { to: `/monitor/${col.id}?tab=pencapaian`, label: 'Lihat Pencapaian Final' };
    default:
      return { to: `/monitor/${col.id}`, label: 'Lihat Detail Campaign' };
  }
}

export default function InfluencerMonitorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const tab = searchParams.get('tab') || 'berjalan';
  const setTab = (t) => setSearchParams({ tab: t });

  const [collabs, setCollabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    try {
      const res = await apiFetch('/collaborations');
      setCollabs(res.collaborations || []);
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
      if (action === 'ACCEPT') setTab('berjalan');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const pendingUndangan = sortCollabsByUrgency(
    collabs.filter((c) => c.status === 'PENDING' && c.initiatedBy === 'BRAND_INVITE'),
    'INFLUENCER'
  );
  const pendingPengajuan = sortCollabsByUrgency(
    collabs.filter((c) => c.status === 'PENDING' && c.initiatedBy !== 'BRAND_INVITE'),
    'INFLUENCER'
  );
  const berjalan = sortCollabsByUrgency(
    collabs.filter((c) => IN_PROGRESS_STATUSES.includes(c.status)),
    'INFLUENCER'
  );
  const selesai = sortCollabsByUrgency(
    collabs.filter((c) => c.status === 'COMPLETED'),
    'INFLUENCER'
  );

  const tabs = [
    { key: 'undangan', label: `Pending Undangan (${pendingUndangan.length})` },
    { key: 'pengajuan', label: `Pending Pengajuan (${pendingPengajuan.length})` },
    { key: 'berjalan', label: `Berjalan (${berjalan.length})` },
    { key: 'selesai', label: `Selesai (${selesai.length})` },
  ];

  const listMap = {
    undangan: pendingUndangan,
    pengajuan: pendingPengajuan,
    berjalan,
    selesai,
  };
  const currentList = listMap[tab] || berjalan;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#30272D]">Monitor Campaign</h1>
        <p className="text-sm text-[#695862]">
          Kelola undangan langsung dari Brand, status pengajuan, pengiriman konten, bukti target KPI, dan klaim reward Anda.
        </p>
      </div>

      {/* 4 Sub-tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`ch-chip ${tab === t.key ? 'ch-chip-active' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat daftar kolaborasi...</div>
      ) : currentList.length === 0 ? (
        <div key={tab} className="animate-fade-up">
          <EmptyState
            title="Belum ada campaign di kategori ini"
            description={
              tab === 'undangan'
                ? 'Undangan langsung dari Brand untuk campaign Public atau Private akan muncul di sini.'
                : tab === 'pengajuan'
                ? 'Pengajuan campaign yang sedang menunggu persetujuan Brand akan muncul di sini.'
                : tab === 'berjalan'
                ? 'Belum ada campaign aktif yang sedang dieksekusi.'
                : 'Campaign yang telah dikonfirmasi pencapaian target KPI-nya akan tampil di sini beserta tombol Klaim Reward.'
            }
            action={
              <Link to="/influencer/discover" className="ch-btn ch-btn-primary ch-btn-sm">
                Jelajahi Campaign Discovery
              </Link>
            }
          />
        </div>
      ) : (
        <div key={tab} className="space-y-3.5">
          {currentList.map((col, idx) => {
            const myPayout = (col.payouts || []).find((p) => p.recipientType === 'INFLUENCER');
            const brandNote = col.brandRevisionNote || col.revisionNote || '';
            const actionLink = getCreatorActionLink(col);
            const isUrgentAction =
              col.status === 'REVISION_REQUESTED' ||
              col.status === 'ACTIVE' ||
              col.status === 'AWAITING_TARGET_PROOF' ||
              (col.status === 'COMPLETED' && !myPayout);

            return (
              <div
                key={col.id}
                style={{ '--stagger-i': Math.min(idx, 5) }}
                className={`ch-card ch-stagger p-5 space-y-3.5 ${isUrgentAction ? '!border-[#C87D87]' : ''}`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={col.campaign.brand.avatarUrl} initials={col.campaign.brand.avatarInitials} name={col.campaign.brand.name} size="md" seed={col.campaign.brand.id} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#695862]">
                        {col.campaign.brand.name} · {col.campaign.platform}
                      </div>
                      <h3 className="font-extrabold text-[#30272D] truncate">{col.campaign.title}</h3>
                      <div className="text-xs text-[#695862] mt-0.5">
                        Reward <strong className="text-[#30272D]">{formatRupiah(col.agreedReward)}</strong> · Tenggat{' '}
                        {formatDateID(col.campaign.deadline)}
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={col.status} contentStatus={col.contentStatus} />
                </div>

                {/* Feature 3: Separated Brand Revision Note */}
                {col.status === 'REVISION_REQUESTED' && brandNote && (
                  <div className="p-3.5 rounded-2xl bg-[#FFE4E6] border border-[#FECDD3] text-xs text-[#9F1239] space-y-1">
                    <div className="font-extrabold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Catatan Revisi dari Brand ({col.campaign.brand.name}):
                    </div>
                    <p className="text-[#881337] leading-relaxed">{brandNote}</p>
                  </div>
                )}

                {/* Feature 4: Target Proof Rejection Notice */}
                {col.status === 'AWAITING_TARGET_PROOF' && col.targetRejectionNote && (
                  <div className="p-3.5 rounded-2xl bg-[#FFE4E6] border border-[#FECDD3] text-xs text-[#9F1239] space-y-1">
                    <div className="font-extrabold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Bukti Target Diminta Ulang oleh Brand ({col.campaign.brand.name}):
                    </div>
                    <p className="text-[#881337] leading-relaxed">{col.targetRejectionNote}</p>
                  </div>
                )}

                <div className="pt-3 border-t border-[#EFDBE0] flex items-center justify-between gap-2 flex-wrap">
                  <Link
                    to={actionLink.to}
                    className="group text-xs font-bold text-[#7A2E4D] hover:underline inline-flex items-center gap-1"
                  >
                    {actionLink.label}
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                  </Link>

                  {tab === 'undangan' && (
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
                    (myPayout ? (
                      <Link to={`/payout/receipt/${myPayout.id}`} className="ch-btn ch-btn-secondary ch-btn-sm">
                        <Receipt className="w-3.5 h-3.5" />
                        Bukti Cair ({myPayout.transactionCode})
                      </Link>
                    ) : (
                      <Link to={`/payout/claim/${col.id}`} className="ch-btn ch-btn-berry ch-btn-sm">
                        <Wallet className="w-3.5 h-3.5" />
                        Klaim Reward
                      </Link>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
