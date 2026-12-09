import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Target,
  Users,
  Send,
  Building2,
  CheckCircle2,
  Lock,
  Link2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  formatAgencyFeeLabel,
  formatCampaignKpiSummary,
  formatCampaignPrice,
  formatCompactNumber,
  formatDateID,
  formatRupiah,
  getCampaignPlatforms,
  getCampaignPricingTag,
  isInfluencerUser,
  isManagedUser,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import SelectTalentModal from '../../components/SelectTalentModal';

export default function CampaignBriefPage({ viaInviteToken = false }) {
  const { id, token } = useParams();
  const [searchParams] = useSearchParams();
  const requestTalentId = searchParams.get('requestTalentId') ? Number(searchParams.get('requestTalentId')) : null;
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [campaign, setCampaign] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedRateCardId, setSelectedRateCardId] = useState('');
  const [applying, setApplying] = useState(false);

  // Feature 2: Smart Rate Card Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState(null); // { mode, rateCard, diffAmount }
  const [negotiationNote, setNegotiationNote] = useState('');

  // Management coordination state
  const [coordNote, setCoordNote] = useState('');
  const [coordinating, setCoordinating] = useState(false);
  const [coordinated, setCoordinated] = useState(false);
  const [selectTalentOpen, setSelectTalentOpen] = useState(false);
  const [requestingTalent, setRequestingTalent] = useState(null);

  const load = async () => {
    setLoadError('');
    try {
      const endpoint = viaInviteToken && token ? `/campaigns/invite/${token}` : `/campaigns/${id}`;
      const res = await apiFetch(endpoint);
      setCampaign(res.campaign);
    } catch (err) {
      setLoadError(err.message);
      setCampaign(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id, token, viaInviteToken]);

  const isInfluencer = isInfluencerUser(user);
  const isManaged = isManagedUser(user);
  const isIndependent = isInfluencer && !isManaged;
  const isAgency = user?.role === 'AGENCY';

  useEffect(() => {
    if (!isAgency || !requestTalentId) {
      setRequestingTalent(null);
      return;
    }
    apiFetch('/agency/talents')
      .then((res) => {
        const match = (res.talents || []).find((t) => Number(t.id) === Number(requestTalentId));
        setRequestingTalent(match || null);
      })
      .catch(() => setRequestingTalent(null));
  }, [isAgency, requestTalentId]);

  const selectedRateCard = (user?.rateCardItems || []).find(
    (rc) => String(rc.id) === String(selectedRateCardId)
  );

  // Compute live price comparison between selected Rate Card and Campaign budget
  const getRateComparison = () => {
    if (!campaign || !selectedRateCard) return null;
    const isRanged = (campaign.pricingType || 'FIXED') === 'RANGED';
    const min = isRanged ? (campaign.rewardMin ?? campaign.rewardAmount) : campaign.rewardAmount;
    const max = isRanged ? (campaign.rewardMax ?? campaign.rewardAmount) : campaign.rewardAmount;
    const rcPrice = selectedRateCard.price;

    if (rcPrice > max) {
      return {
        status: 'HIGHER',
        diff: rcPrice - max,
        min,
        max,
        isRanged,
        allowNegotiateUp: Boolean(campaign.allowNegotiateUp),
      };
    }
    if (rcPrice < min) {
      return {
        status: 'LOWER',
        diff: min - rcPrice,
        min,
        max,
        isRanged,
        allowNegotiateUp: Boolean(campaign.allowNegotiateUp),
      };
    }
    return { status: 'MATCH', diff: 0, min, max, isRanged, allowNegotiateUp: Boolean(campaign.allowNegotiateUp) };
  };

  const comparison = getRateComparison();

  const submitApplication = async ({ proposedReward, pricingDiffStatus, note = '' }) => {
    setApplying(true);
    try {
      const res = await apiFetch('/collaborations/apply', {
        method: 'POST',
        body: {
          campaignId: campaign.id,
          selectedRateCardId: selectedRateCard ? selectedRateCard.id : undefined,
          proposedReward,
          pricingDiffStatus,
          negotiationNote: note,
          inviteToken: viaInviteToken ? token : undefined,
        },
      });
      showToast(res.message);
      setConfirmModal(null);
      setNegotiationNote('');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setApplying(false);
    }
  };

  const handleApplyClick = () => {
    if (!selectedRateCard || !comparison || comparison.status === 'MATCH') {
      const defaultPrice = selectedRateCard ? selectedRateCard.price : campaign.rewardAmount;
      submitApplication({ proposedReward: defaultPrice, pricingDiffStatus: 'MATCH' });
      return;
    }

    // Open Smart Confirmation Prompt based on exact scenario
    if (comparison.status === 'HIGHER') {
      if (!comparison.isRanged) {
        setConfirmModal({ mode: 'HIGHER_FIXED', ...comparison });
      } else if (comparison.allowNegotiateUp) {
        setConfirmModal({ mode: 'HIGHER_RANGED_NEGOTIABLE', ...comparison });
      } else {
        setConfirmModal({ mode: 'HIGHER_RANGED_CAPPED', ...comparison });
      }
    } else if (comparison.status === 'LOWER') {
      setConfirmModal({ mode: 'LOWER', ...comparison });
    }
  };

  const handleCoordinate = async (e) => {
    e.preventDefault();
    setCoordinating(true);
    try {
      const effectiveToken = viaInviteToken && token ? token : campaign.inviteToken || '';
      const res = await apiFetch('/agency/coordinate', {
        method: 'POST',
        body: {
          campaignId: campaign.id,
          talentId: user?.id,
          ...(effectiveToken ? { inviteToken: effectiveToken } : {}),
          note: coordNote,
        },
      });
      setCoordinated(true);
      setCoordNote('');
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCoordinating(false);
    }
  };

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat brief campaign...</div>;
  if (!campaign) {
    return (
      <div className="max-w-xl mx-auto">
        <EmptyState
          icon={Lock}
          title={viaInviteToken ? 'Tautan Undangan Tidak Tersedia' : 'Brief Campaign Tidak Ditemukan'}
          description={
            loadError ||
            'Tautan undangan campaign ini tidak valid, sudah dinonaktifkan, atau campaign telah ditutup oleh Brand.'
          }
          action={
            <Link to="/" className="ch-btn ch-btn-primary ch-btn-sm">
              Kembali ke Beranda
            </Link>
          }
        />
      </div>
    );
  }

  const myCollab = campaign.myCollaboration;
  const pricingTag = getCampaignPricingTag(campaign);
  const selectTalentHref =
    viaInviteToken && token
      ? `/agency/campaigns/${campaign.id}/select-talent?inviteToken=${encodeURIComponent(token)}`
      : `/agency/campaigns/${campaign.id}/select-talent`;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
          <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
          Brief Campaign
        </button>
        <div className="flex items-center gap-2 flex-wrap">
          {viaInviteToken && (
            <span className="ch-badge ch-badge-active inline-flex items-center gap-1">
              {campaign.visibility === 'PRIVATE' ? (
                <>
                  <Lock className="w-3 h-3" />
                  Campaign Private · Akses Tautan Undangan
                </>
              ) : (
                <>
                  <Link2 className="w-3 h-3" />
                  Tautan Undangan Campaign
                </>
              )}
            </span>
          )}
          {getCampaignPlatforms(campaign).map((plat) => (
            <span key={plat} className="ch-badge ch-badge-neutral">
              {plat}
            </span>
          ))}
        </div>
      </div>

      {/* Host Brand Banner */}
      <Link to={`/brands/${campaign.brand.id}`} className="block ch-card ch-card-interactive p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Avatar src={campaign.brand.avatarUrl} initials={campaign.brand.avatarInitials} name={campaign.brand.name} size="lg" seed={campaign.brand.id} />
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#695862]">Penyelenggara Brand</span>
              <h2 className="font-extrabold text-base text-[#30272D]">{campaign.brand.name}</h2>
              <p className="text-xs text-[#695862]">{campaign.brand.category} · {campaign.brand.city}</p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#7A2E4D] shrink-0">Profil Brand →</span>
        </div>
      </Link>

      {/* Main Brief Card */}
      <div className="ch-card p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span className="ch-badge ch-badge-neutral">{campaign.category}</span>
              <span className={`ch-badge ${campaign.visibility === 'PRIVATE' ? 'ch-badge-active' : 'ch-badge-done'}`}>
                {campaign.visibility}
              </span>
              <span className="ch-badge ch-badge-neutral">{pricingTag}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-[#30272D]">{campaign.title}</h1>
          </div>
          <div className="ch-panel-peach px-5 py-3 text-left sm:text-right shrink-0">
            <div className="text-[11px] font-bold text-[#695862]">
              {campaign.pricingType === 'RANGED' ? 'Rentang Reward · Bisa Ditawar' : 'Reward · Harga Tetap'}
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-[#30272D] tabular-nums">
              {formatCampaignPrice(campaign)}
            </div>
            {campaign.pricingType === 'RANGED' && campaign.allowNegotiateUp && (
              <div className="text-[10px] font-bold text-[#7A2E4D] mt-0.5">
                Bisa tawar di atas batas maksimal
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-[#EFDBE0]">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#695862]">Deskripsi & Arahan Brief</h3>
          <p className="text-sm text-[#4A4A4A] leading-relaxed whitespace-pre-line">{campaign.brief}</p>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#695862]">Deliverables Wajib</h3>
          <div className="p-4 rounded-2xl bg-[#FAF0F2] text-sm font-bold text-[#30272D]">
            {campaign.deliverables}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl border border-[#EFDBE0]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#695862]">
              <Users className="w-3.5 h-3.5 text-[#7A2E4D]" /> Persyaratan
            </div>
            <div className="text-sm font-extrabold text-[#30272D] mt-1">
              Min. {formatCompactNumber(campaign.minFollowers)} · ER {campaign.minEr}%
            </div>
          </div>
          <div className="p-4 rounded-2xl border border-[#EFDBE0]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#695862]">
              <Target className="w-3.5 h-3.5 text-[#7A2E4D]" /> Target KPI
            </div>
            <div className="text-sm font-extrabold text-[#30272D] mt-1 tabular-nums">
              {formatCampaignKpiSummary(campaign, { prefix: '' })}
            </div>
          </div>
          <div className="p-4 rounded-2xl border border-[#EFDBE0]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#695862]">
              <Calendar className="w-3.5 h-3.5 text-[#7A2E4D]" /> Tenggat Waktu
            </div>
            <div className="text-sm font-extrabold text-[#30272D] mt-1">
              {formatDateID(campaign.deadline)}
            </div>
          </div>
        </div>

        {/* Role-Aware Action Section */}
        <div className="pt-4 border-t border-[#EFDBE0]">
          {myCollab ? (
            <div className="p-4 rounded-2xl bg-[#FAF0F2] flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[#166534]" />
                <div>
                  <div className="text-sm font-bold text-[#30272D]">Anda sudah terdaftar pada campaign ini</div>
                  <div className="text-xs text-[#695862]">Pantau progresnya di halaman Monitor.</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={myCollab.status} contentStatus={myCollab.contentStatus} />
                <Link to={`/monitor/${myCollab.id}`} className="ch-btn ch-btn-primary ch-btn-sm">
                  Buka Monitor
                </Link>
              </div>
            </div>
          ) : isIndependent ? (
            <div className="space-y-3">
              {user.rateCardItems?.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#695862] uppercase">
                    Pilih Paket Rate Card Anda (Opsional)
                  </label>
                  <select
                    value={selectedRateCardId}
                    onChange={(e) => setSelectedRateCardId(e.target.value)}
                    className="ch-select"
                  >
                    <option value="">
                      Mengikuti standar anggaran campaign ({formatCampaignPrice(campaign)})
                    </option>
                    {user.rateCardItems.map((rc) => (
                      <option key={rc.id} value={rc.id}>
                        {rc.platform} · {rc.deliverable} ({formatRupiah(rc.price)})
                      </option>
                    ))}
                  </select>

                  {/* Feature 2: Real-Time Price Comparison Indicator */}
                  {comparison && (
                    <div
                      key={`${selectedRateCardId}-${comparison.status}`}
                      className={`px-3.5 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-fade-up ${
                        comparison.status === 'MATCH'
                          ? 'bg-[#DCFCE7]/70 text-[#166534] border border-[#BBF7D0]'
                          : comparison.status === 'HIGHER'
                          ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]'
                          : 'bg-[#FAF0F2] text-[#7A2E4D] border border-[#EFDBE0]'
                      }`}
                    >
                      {comparison.status === 'MATCH' ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Harga Rate Card sesuai dengan anggaran campaign.</span>
                        </>
                      ) : comparison.status === 'HIGHER' ? (
                        <>
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>
                            Harga Rate Card <strong>+{formatRupiah(comparison.diff)} di atas anggaran</strong>{' '}
                            ({formatCampaignPrice(campaign)}).
                          </span>
                        </>
                      ) : (
                        <>
                          <Info className="w-4 h-4 shrink-0" />
                          <span>
                            Harga Rate Card <strong>{formatRupiah(comparison.diff)} lebih rendah</strong> dari anggaran
                            campaign ({formatCampaignPrice(campaign)}).
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleApplyClick}
                disabled={applying}
                className="ch-btn ch-btn-primary w-full py-3.5"
              >
                <Send className="w-4 h-4" />
                {applying ? 'Mengirim Pengajuan...' : 'Ajukan Kerja Sama Sekarang'}
              </button>
            </div>
          ) : isManaged ? (
            <div className="ch-panel-peach p-5 space-y-3.5">
              <div className="flex items-center gap-2 font-extrabold text-sm text-[#30272D]">
                <Building2 className="w-4 h-4 text-[#7A2E4D]" />
                Koordinasi Melalui Management
              </div>
              <p className="text-xs text-[#4A4A4A] leading-relaxed">
                Akun Anda berstatus <strong>Influencer · Management</strong> di bawah naungan{' '}
                <strong>{user.agency?.name || 'Agency Management'}</strong> ({formatAgencyFeeLabel(user)}).
                Pengajuan ke campaign dilakukan oleh pihak Agency agar negosiasi dan fee tetap tersinkronisasi.
              </p>

              {coordinated ? (
                <div className="p-3.5 rounded-2xl bg-[#DCFCE7] border border-[#BBF7D0] text-[#166534] text-xs font-bold flex items-center gap-2 animate-pop-in">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Permintaan koordinasi sudah dikirim ke {user.agency?.name}! Pihak Agency telah menerima notifikasi.
                </div>
              ) : user.agency ? (
                <form onSubmit={handleCoordinate} className="space-y-2.5 pt-1">
                  <input
                    type="text"
                    value={coordNote}
                    onChange={(e) => setCoordNote(e.target.value)}
                    placeholder="Catatan singkat untuk Agency (opsional, misal: jadwal kosong minggu ini)"
                    className="ch-input py-2.5 text-xs bg-white"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="submit" disabled={coordinating} className="ch-btn ch-btn-primary ch-btn-sm">
                      <Send className="w-3.5 h-3.5" />
                      {coordinating ? 'Mengirim ke Agency...' : 'Minta Agency Ajukan Saya'}
                    </button>
                    <Link to="/influencer/partnership" className="ch-btn ch-btn-secondary ch-btn-sm inline-flex">
                      Lihat Detail Kemitraan
                    </Link>
                  </div>
                </form>
              ) : (
                <Link to="/influencer/partnership" className="ch-btn ch-btn-secondary ch-btn-sm inline-flex">
                  Lihat Detail Kemitraan Management
                </Link>
              )}
            </div>
          ) : isAgency ? (
            <div className="space-y-3">
              {requestTalentId && (
                <div className="p-4 rounded-2xl bg-[#F7D6D0]/55 border border-[#E2B4BD] text-xs sm:text-sm text-[#30272D] flex items-start gap-2.5 animate-fade-up">
                  <Info className="w-4 h-4 text-[#7A2E4D] shrink-0 mt-0.5" />
                  <div>
                    Talent binaan Anda (
                    <strong>{requestingTalent ? requestingTalent.name : `Talent #${requestTalentId}`}</strong>) meminta
                    untuk diajukan ke {campaign.visibility === 'PRIVATE' ? 'campaign private' : 'campaign'} ini.
                  </div>
                </div>
              )}
              {campaign.agencyCollaborations?.length > 0 && (
                <div className="text-xs font-semibold text-[#695862] bg-[#FAF0F2] px-4 py-2.5 rounded-2xl">
                  Sudah ada <strong>{campaign.agencyCollaborations.length} talent</strong> dari roster Anda yang
                  diajukan pada campaign ini.
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelectTalentOpen(true)}
                className="ch-btn ch-btn-primary w-full py-3.5"
              >
                <Users className="w-4 h-4" />
                {requestingTalent
                  ? `Rekomendasikan ${requestingTalent.name} / Pilih Talent`
                  : 'Ajukan / Rekomendasikan Talent'}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Quick Select Talent Modal for Agency (No page bounce!) */}
      <SelectTalentModal
        open={selectTalentOpen}
        onClose={() => setSelectTalentOpen(false)}
        campaign={campaign}
        inviteToken={viaInviteToken ? token || '' : campaign.inviteToken || ''}
        defaultSelectedTalentId={requestTalentId}
        onRecommended={load}
      />

      {/* Feature 2: Smart Rate Card Confirmation Modal */}
      <Modal
        open={Boolean(confirmModal)}
        onClose={() => setConfirmModal(null)}
        title={
          confirmModal?.mode === 'LOWER'
            ? 'Harga Rate Card Lebih Rendah dari Anggaran'
            : 'Perbedaan Harga Rate Card & Anggaran Campaign'
        }
        subtitle="Pilih nominal pengajuan yang paling sesuai sebelum mengirim ke Brand."
      >
        {confirmModal && selectedRateCard && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] space-y-2 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#695862]">Anggaran Campaign</span>
                <span className="font-extrabold text-[#30272D]">{formatCampaignPrice(campaign)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#695862]">Rate Card Dipilih</span>
                <span className="font-extrabold text-[#7A2E4D]">{formatRupiah(selectedRateCard.price)}</span>
              </div>
            </div>

            {confirmModal.mode === 'HIGHER_FIXED' && (
              <>
                <p className="text-xs text-[#4A4A4A] leading-relaxed">
                  Brand menetapkan <strong>Harga Tetap ({formatRupiah(confirmModal.max)})</strong> untuk campaign ini,
                  sedangkan paket Rate Card Anda lebih tinggi sebesar{' '}
                  <strong>+{formatRupiah(confirmModal.diff)}</strong>. Apakah Anda ingin tetap mengajukan dengan harga
                  tetap dari Brand?
                </p>
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() =>
                      submitApplication({
                        proposedReward: confirmModal.max,
                        pricingDiffStatus: 'MATCH',
                      })
                    }
                    className="ch-btn ch-btn-primary w-full !whitespace-normal text-center"
                  >
                    Ajukan dengan Harga Campaign ({formatRupiah(confirmModal.max)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmModal(null)}
                    className="ch-btn ch-btn-secondary w-full !whitespace-normal text-center"
                  >
                    Pilih Paket Lain / Batal
                  </button>
                </div>
              </>
            )}

            {confirmModal.mode === 'HIGHER_RANGED_NEGOTIABLE' && (
              <>
                <p className="text-xs text-[#4A4A4A] leading-relaxed">
                  Rate Card Anda <strong>+{formatRupiah(confirmModal.diff)}</strong> di atas batas maksimal Brand, namun
                  Brand mengizinkan penawaran lebih tinggi. Anda dapat menambahkan catatan negosiasi agar Brand
                  memahami nilai tambah paket Anda.
                </p>
                <div>
                  <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                    Catatan Negosiasi untuk Brand (Opsional)
                  </label>
                  <textarea
                    rows={3}
                    value={negotiationNote}
                    onChange={(e) => setNegotiationNote(e.target.value)}
                    placeholder="Contoh: Termasuk konsep kreatif, 2x revisi, dan usage rights organik 30 hari."
                    className="ch-textarea text-sm"
                  />
                </div>
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() =>
                      submitApplication({
                        proposedReward: selectedRateCard.price,
                        pricingDiffStatus: 'HIGHER',
                        note: negotiationNote,
                      })
                    }
                    className="ch-btn ch-btn-primary w-full !whitespace-normal text-center"
                  >
                    Kirim sebagai Penawaran ({formatRupiah(selectedRateCard.price)})
                  </button>
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() =>
                      submitApplication({
                        proposedReward: confirmModal.max,
                        pricingDiffStatus: 'MATCH',
                        note: negotiationNote,
                      })
                    }
                    className="ch-btn ch-btn-secondary w-full !whitespace-normal text-center"
                  >
                    Sesuaikan ke Batas Maksimal ({formatRupiah(confirmModal.max)})
                  </button>
                </div>
              </>
            )}

            {confirmModal.mode === 'HIGHER_RANGED_CAPPED' && (
              <>
                <p className="text-xs text-[#4A4A4A] leading-relaxed">
                  Campaign ini memiliki batas anggaran maksimal sebesar{' '}
                  <strong>{formatRupiah(confirmModal.max)}</strong> dan tidak menerima penawaran di atas batas tersebut.
                </p>
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() =>
                      submitApplication({
                        proposedReward: confirmModal.max,
                        pricingDiffStatus: 'MATCH',
                      })
                    }
                    className="ch-btn ch-btn-primary w-full !whitespace-normal text-center"
                  >
                    Sesuaikan ke {formatRupiah(confirmModal.max)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmModal(null)}
                    className="ch-btn ch-btn-secondary w-full !whitespace-normal text-center"
                  >
                    Batal
                  </button>
                </div>
              </>
            )}

            {confirmModal.mode === 'LOWER' && (
              <>
                <p className="text-xs text-[#4A4A4A] leading-relaxed">
                  Paket Rate Card Anda ({formatRupiah(selectedRateCard.price)}) lebih rendah{' '}
                  <strong>{formatRupiah(confirmModal.diff)}</strong> dari anggaran Brand (
                  {formatRupiah(confirmModal.min)}). Kami merekomendasikan menggunakan anggaran campaign agar Anda tidak
                  memasang harga terlalu rendah.
                </p>
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() =>
                      submitApplication({
                        proposedReward: confirmModal.min,
                        pricingDiffStatus: 'MATCH',
                      })
                    }
                    className="ch-btn ch-btn-primary w-full !whitespace-normal text-center"
                  >
                    Gunakan Anggaran Campaign ({formatRupiah(confirmModal.min)})
                  </button>
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() =>
                      submitApplication({
                        proposedReward: selectedRateCard.price,
                        pricingDiffStatus: 'LOWER',
                      })
                    }
                    className="ch-btn ch-btn-secondary w-full !whitespace-normal text-center"
                  >
                    Tetap Ajukan dengan Rate Card ({formatRupiah(selectedRateCard.price)})
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
