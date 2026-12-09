import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Film,
  BarChart3,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Send,
  Wallet,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  Play,
  Receipt,
  Upload,
  Target,
  RotateCcw,
  Lock,
  Layers,
  Info,
  X,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  evaluateKpiMetric,
  formatAgencyFeeLabel,
  formatCampaignKpiSummary,
  formatCampaignPrice,
  formatDateID,
  formatKpiValue,
  formatRupiah,
  getCampaignPlatforms,
  isInfluencerUser,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';

export default function CollaborationDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [collab, setCollab] = useState(null);
  const [siblings, setSiblings] = useState([]);
  const [loading, setLoading] = useState(true);

  const tab = searchParams.get('tab') || 'detail';
  const setTab = (t) => setSearchParams({ tab: t });

  // Content submission form (Influencer or Agency)
  const [contentUrl, setContentUrl] = useState('');
  const [contentCaption, setContentCaption] = useState('');
  const [submittingContent, setSubmittingContent] = useState(false);

  // Brand Content Review Modals & Actions
  const [revModalOpen, setRevModalOpen] = useState(false);
  const [brandRevisionNote, setBrandRevisionNote] = useState('');
  const [requestingRev, setRequestingRev] = useState(false);
  const [approvingContent, setApprovingContent] = useState(false);

  // Target KPI Proof Submission (Influencer / Agency)
  const [proofForm, setProofForm] = useState({
    achievedViews: '',
    achievedLikes: '',
    achievedComments: '',
    achievedEr: '',
    targetProofUrl: '',
    targetProofImage: '',
    targetProofNote: '',
  });
  const [submittingProof, setSubmittingProof] = useState(false);

  // Brand Target Verification Modal & Actions
  const [rejectProofOpen, setRejectProofOpen] = useState(false);
  const [targetRejectionNote, setTargetRejectionNote] = useState('');
  const [rejectingProof, setRejectingProof] = useState(false);
  const [confirmingTarget, setConfirmingTarget] = useState(false);

  const load = async () => {
    try {
      const res = await apiFetch(`/collaborations/${id}`);
      const c = res.collaboration;
      setCollab(c);
      setSiblings(res.campaignCollaborations || []);
      setContentUrl(c.contentUrl || '');
      setContentCaption(c.contentCaption || '');
      setProofForm({
        achievedViews: c.achievedViews || c.views || '',
        achievedLikes: c.achievedLikes || c.likes || '',
        achievedComments: c.achievedComments || c.comments || '',
        achievedEr: c.achievedEr || '',
        targetProofUrl: c.targetProofUrl || '',
        targetProofImage: c.targetProofImage || '',
        targetProofNote: c.targetProofNote || '',
      });
    } catch (err) {
      showToast(err.message, 'error');
      setCollab(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleRespondPending = async (action) => {
    try {
      const res = await apiFetch(`/collaborations/${id}/respond`, {
        method: 'POST',
        body: { action },
      });
      showToast(res.message);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSubmitContent = async (e) => {
    e.preventDefault();
    setSubmittingContent(true);
    try {
      const res = await apiFetch(`/collaborations/${id}/submit-content`, {
        method: 'POST',
        body: { contentUrl, contentCaption },
      });
      showToast(res.message);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingContent(false);
    }
  };

  const handleRequestRevision = async (e) => {
    e.preventDefault();
    setRequestingRev(true);
    try {
      const res = await apiFetch(`/collaborations/${id}/request-revision`, {
        method: 'POST',
        body: { brandRevisionNote },
      });
      showToast(res.message);
      setRevModalOpen(false);
      setBrandRevisionNote('');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRequestingRev(false);
    }
  };

  // Feature 4 Stage 1: Brand approves content -> moves to AWAITING_TARGET_PROOF (Payout stays locked)
  const handleApproveContent = async () => {
    setApprovingContent(true);
    try {
      const res = await apiFetch(`/collaborations/${id}/approve-content`, {
        method: 'POST',
        body: {},
      });
      showToast(res.message);
      await load();
      setTab('pencapaian');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setApprovingContent(false);
    }
  };

  // Feature 4 Stage 2: Influencer / Agency submits KPI Target Proof
  const handleProofImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Unggah berkas gambar (PNG, JPG, WEBP) untuk screenshot insight.', 'error');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      showToast('Ukuran gambar maksimal 3MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setProofForm((prev) => ({ ...prev, targetProofImage: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitTargetProof = async (e) => {
    e.preventDefault();
    setSubmittingProof(true);
    try {
      const res = await apiFetch(`/collaborations/${id}/submit-target-proof`, {
        method: 'POST',
        body: {
          achievedViews: Number(proofForm.achievedViews),
          achievedLikes: Number(proofForm.achievedLikes || 0),
          achievedComments: Number(proofForm.achievedComments || 0),
          achievedEr: proofForm.achievedEr !== '' ? Number(proofForm.achievedEr) : undefined,
          targetProofUrl: proofForm.targetProofUrl,
          targetProofImage: proofForm.targetProofImage,
          targetProofNote: proofForm.targetProofNote,
        },
      });
      showToast(res.message);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingProof(false);
    }
  };

  // Feature 4 Stage 3a: Brand rejects target proof -> back to AWAITING_TARGET_PROOF
  const handleRejectTargetProof = async (e) => {
    e.preventDefault();
    setRejectingProof(true);
    try {
      const res = await apiFetch(`/collaborations/${id}/reject-target-proof`, {
        method: 'POST',
        body: { targetRejectionNote },
      });
      showToast(res.message);
      setRejectProofOpen(false);
      setTargetRejectionNote('');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRejectingProof(false);
    }
  };

  // Feature 4 Stage 3b: Brand confirms target achieved -> COMPLETED & unlocks payout!
  const handleConfirmTarget = async () => {
    setConfirmingTarget(true);
    try {
      const res = await apiFetch(`/collaborations/${id}/confirm-target`, {
        method: 'POST',
        body: {},
      });
      showToast(res.message);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setConfirmingTarget(false);
    }
  };

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat monitor campaign...</div>;
  if (!collab) return <EmptyState title="Kolaborasi tidak ditemukan" />;

  const isBrand = user.role === 'BRAND';
  const isAgency = user.role === 'AGENCY';
  const isInfluencer = isInfluencerUser(user);

  // Strictly ONLY executing Influencer can upload content or KPI target proof (Agency is strictly read-only!)
  const canSubmitContent = isInfluencer && ['ACTIVE', 'REVISION_REQUESTED'].includes(collab.status);
  const canSubmitTargetProof = isInfluencer && collab.status === 'AWAITING_TARGET_PROOF';

  const recipientType = isAgency ? 'AGENCY' : 'INFLUENCER';
  const myPayout = (collab.payouts || []).find((p) => p.recipientType === recipientType);

  const canRespondPending =
    collab.status === 'PENDING' &&
    ((collab.initiatedBy === 'BRAND_INVITE' && (isInfluencer || isAgency)) ||
      (collab.initiatedBy !== 'BRAND_INVITE' && isBrand));

  const actualViews = collab.achievedViews || collab.views || 0;
  const actualLikes = collab.achievedLikes || collab.likes || 0;
  const actualComments = collab.achievedComments || collab.comments || 0;
  const actualEr = Number(collab.achievedEr || 0);
  const kpiSummaryLabel = formatCampaignKpiSummary(collab.campaign, { prefix: '' });

  const revisionText = collab.brandRevisionNote || collab.revisionNote || '';
  const hasNegotiationInfo =
    (collab.pricingDiffStatus && collab.pricingDiffStatus !== 'MATCH') || Boolean(collab.negotiationNote);

  const computedErPreview =
    Number(proofForm.achievedViews) > 0
      ? (((Number(proofForm.achievedLikes || 0) + Number(proofForm.achievedComments || 0)) /
          Number(proofForm.achievedViews)) *
          100
        ).toFixed(2)
      : '0.00';

  const feeSchemeInfo = collab.agency
    ? {
        agencyFeeType: collab.agencyFeeType || collab.influencer?.agencyFeeType || 'PERCENTAGE',
        commissionPct: collab.agencyCommissionPct || collab.influencer?.defaultCommissionPct || 0,
        agencyFixedFee: collab.agencyFixedFee || collab.influencer?.agencyFixedFee || 0,
      }
    : null;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5 flex-wrap">
        <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
          <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
          Monitor Campaign
        </button>
        <div className="flex items-center gap-2 flex-wrap">
          {isBrand && (
            <Link
              to={`/brand/campaigns/${collab.campaignId}/content`}
              className="ch-btn ch-btn-secondary ch-btn-sm"
            >
              <Layers className="w-3.5 h-3.5" />
              Pusat Konten Campaign
            </Link>
          )}
          <StatusBadge status={collab.status} contentStatus={collab.contentStatus} />
        </div>
      </div>

      {/* Agency Active Talent Context Banner */}
      {isAgency && collab.influencer && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#FAF0F2] border border-[#E2B4BD] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar src={collab.influencer.avatarUrl} initials={collab.influencer.avatarInitials} name={collab.influencer.name} size="sm" seed={collab.influencer.id} />
            <div className="min-w-0">
              <div className="text-xs text-[#695862]">
                Mengelola kolaborasi atas nama:{' '}
                <strong className="text-[#30272D]">{collab.influencer.name}</strong>
              </div>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                {collab.influencer.username && (
                  <span className="text-[11px] font-bold text-[#7A2E4D]">@{collab.influencer.username}</span>
                )}
                {feeSchemeInfo && (
                  <span className="ch-badge ch-badge-active text-[10px]">
                    {formatAgencyFeeLabel(feeSchemeInfo)}
                  </span>
                )}
              </div>
            </div>
          </div>
          <Link
            to={`/agency/talents/${collab.influencer.id}`}
            className="group text-xs font-extrabold text-[#7A2E4D] hover:underline inline-flex items-center gap-1 shrink-0"
          >
            Profil Talent
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
          </Link>
        </div>
      )}

      {/* Sub-navigation Tabs (Detail | Konten | Pencapaian) */}
      <div className="ch-card p-1.5 grid grid-cols-3 gap-1.5">
        {[
          { key: 'detail', label: 'Detail', icon: FileText },
          { key: 'konten', label: 'Konten', icon: Film },
          { key: 'pencapaian', label: 'Pencapaian', icon: BarChart3 },
        ].map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`py-2.5 px-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.98] ${
                active
                  ? 'bg-[#30272D] text-white'
                  : 'text-[#695862] hover:bg-[#FAF0F2] hover:text-[#30272D]'
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Pending Action Bar if applicable */}
      {canRespondPending && (
        <div className="ch-panel-peach p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-sm text-[#30272D]">
              {collab.initiatedBy === 'BRAND_INVITE'
                ? 'Undangan Kerja Sama Menunggu Respons'
                : 'Pengajuan Kerja Sama Menunggu Persetujuan Brand'}
            </h3>
            <p className="text-xs text-[#4A4A4A] mt-0.5">
              {collab.initiatedBy !== 'BRAND_INVITE' && hasNegotiationInfo
                ? `Kreator mengajukan nominal ${formatRupiah(collab.proposedReward || collab.agreedReward)}. Menyetujui akan mengunci nominal ini sebagai nilai kontrak.`
                : 'Klik Terima untuk memulai eksekusi campaign atau Tolak jika belum sesuai.'}
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button type="button" onClick={() => handleRespondPending('REJECT')} className="ch-btn ch-btn-danger ch-btn-sm">
              Tolak
            </button>
            <button type="button" onClick={() => handleRespondPending('ACCEPT')} className="ch-btn ch-btn-primary ch-btn-sm">
              Terima
            </button>
          </div>
        </div>
      )}

      <div className="min-h-[340px]">
        {/* TAB 1: DETAIL */}
        {tab === 'detail' && (
          <div key="detail" className="space-y-4 animate-fade-up">
            <div className="ch-card p-6 space-y-4">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#695862]">
                    <Link to={`/brands/${collab.campaign.brand.id}`} className="hover:underline text-[#7A2E4D]">
                      {collab.campaign.brand.name}
                    </Link>
                    <span>•</span>
                    <span>{collab.campaign.visibility}</span>
                    <span>•</span>
                    <span>{collab.campaign.platform}</span>
                  </div>
                  <h1 className="text-xl font-extrabold text-[#30272D] mt-1">{collab.campaign.title}</h1>
                </div>
                <div className="ch-panel-peach px-4 py-2 text-right">
                  <div className="text-[11px] font-bold text-[#695862]">
                    {collab.status === 'PENDING' ? 'Nominal Diajukan' : 'Reward Disepakati'}
                  </div>
                  <div className="text-lg font-extrabold text-[#30272D]">{formatRupiah(collab.agreedReward)}</div>
                </div>
              </div>

              {/* Negotiation / Price Comparison Box (Feature 2) */}
              {hasNegotiationInfo && (
                <div
                  className={`p-4 rounded-2xl border space-y-1.5 ${
                    collab.pricingDiffStatus === 'HIGHER'
                      ? 'bg-[#FFF7ED] border-[#FDBA74]'
                      : collab.pricingDiffStatus === 'LOWER'
                      ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                      : 'bg-[#FAF0F2] border-[#EFDBE0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-[#30272D]">
                      Perbandingan Anggaran & Penawaran Kreator
                    </span>
                    {collab.pricingDiffStatus === 'HIGHER' && (
                      <span className="ch-badge ch-badge-pending text-[11px]">Di Atas Anggaran</span>
                    )}
                    {collab.pricingDiffStatus === 'LOWER' && (
                      <span className="ch-badge ch-badge-active text-[11px]">Di Bawah Anggaran</span>
                    )}
                  </div>
                  <div className="text-xs text-[#4A4A4A] flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      Anggaran Campaign: <strong className="text-[#30272D]">{formatCampaignPrice(collab.campaign)}</strong>
                    </span>
                    <span>
                      Diajukan Kreator:{' '}
                      <strong className="text-[#7A2E4D]">{formatRupiah(collab.proposedReward || collab.agreedReward)}</strong>
                    </span>
                  </div>
                  {collab.negotiationNote && (
                    <p className="text-xs text-[#30272D] bg-white/80 rounded-xl p-2.5 border border-[#EFDBE0]">
                      <strong>Catatan Negosiasi Kreator:</strong> {collab.negotiationNote}
                    </p>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-[#EFDBE0] space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#695862]">Brief & Panduan Eksekusi</h3>
                <p className="text-sm text-[#4A4A4A] leading-relaxed whitespace-pre-line">{collab.campaign.brief}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-2xl bg-[#FAF0F2]">
                  <div className="text-[11px] font-bold text-[#695862] uppercase">Deliverables</div>
                  <div className="text-sm font-bold text-[#30272D] mt-0.5">{collab.campaign.deliverables}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#FAF0F2]">
                  <div className="text-[11px] font-bold text-[#695862] uppercase">Target KPI & Tenggat</div>
                  <div className="text-sm font-bold text-[#30272D] mt-0.5 tabular-nums">
                    {kpiSummaryLabel} · {formatDateID(collab.campaign.deadline)}
                  </div>
                </div>
              </div>
            </div>

            {/* Assigned Talent & Agency Card */}
            <div className="ch-card p-5 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3.5">
                <Avatar src={collab.influencer.avatarUrl} initials={collab.influencer.avatarInitials} name={collab.influencer.name} size="md" seed={collab.influencer.id} />
                <div>
                  <div className="text-xs font-bold text-[#695862]">Kreator Pelaksana</div>
                  <Link to={`/creators/${collab.influencer.id}`} className="font-extrabold text-[#30272D] hover:underline">
                    {collab.influencer.name}
                  </Link>
                  <div className="text-xs text-[#695862]">
                    {collab.agency
                      ? `Dikelola ${collab.agency.name} (${formatAgencyFeeLabel(feeSchemeInfo)})`
                      : 'Kreator Independent (Komisi 0%)'}
                  </div>
                </div>
              </div>
              {['ACTIVE', 'CONTENT_SUBMITTED', 'REVISION_REQUESTED'].includes(collab.status) && (
                <button type="button" onClick={() => setTab('konten')} className="ch-btn ch-btn-primary ch-btn-sm">
                  Buka Tab Konten
                </button>
              )}
              {['AWAITING_TARGET_PROOF', 'TARGET_PROOF_SUBMITTED', 'COMPLETED'].includes(collab.status) && (
                <button type="button" onClick={() => setTab('pencapaian')} className="ch-btn ch-btn-primary ch-btn-sm">
                  Buka Tab Pencapaian
                </button>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: KONTEN */}
        {tab === 'konten' && (
          <div key="konten" className="space-y-4 animate-fade-up">
            {/* Feature 3: Strictly Separated Brand Revision Note Banner */}
            {collab.status === 'REVISION_REQUESTED' && revisionText && (
              <div className="p-5 rounded-2xl bg-[#FFE4E6] border-[1.5px] border-[#FECDD3] space-y-1.5">
                <div className="flex items-center gap-2 text-[#9F1239] font-extrabold text-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Catatan Revisi dari Brand ({collab.campaign.brand.name})
                </div>
                <p className="text-sm text-[#881337] leading-relaxed whitespace-pre-line">{revisionText}</p>
              </div>
            )}

            {/* Stage 2/3 Status Shortcuts on Konten Tab */}
            {collab.status === 'AWAITING_TARGET_PROOF' && (
              <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-[#1E40AF] flex items-center gap-1.5">
                    <Target className="w-4 h-4" />
                    Konten Disetujui · Lanjut ke Tahap Pengejaran Target KPI
                  </div>
                  <p className="text-xs text-[#1E3A8A]">
                    {isBrand
                      ? 'Menunggu kreator mengunggah bukti pencapaian target KPI. Pencairan reward tetap terkunci sampai target dikonfirmasi.'
                      : isAgency
                      ? `Konten ${collab.influencer.name} telah disetujui Brand! Menunggu kreator mengunggah bukti pencapaian target KPI di tab Pencapaian.`
                      : 'Konten Anda sudah disetujui! Unggah bukti pencapaian target KPI di tab Pencapaian setelah target terpenuhi.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('pencapaian')}
                  className="ch-btn ch-btn-primary ch-btn-sm shrink-0"
                >
                  {isBrand || isAgency ? 'Pantau Target KPI' : 'Unggah Bukti Target'}
                </button>
              </div>
            )}

            {collab.status === 'TARGET_PROOF_SUBMITTED' && (
              <div className="p-4 rounded-2xl bg-[#F3E8FF] border border-[#D8B4FE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-[#6B21A8]">
                    Bukti Pencapaian Target KPI Telah Dikirim
                  </div>
                  <p className="text-xs text-[#581C87]">
                    {isBrand
                      ? 'Silakan verifikasi angka & bukti insight pada tab Pencapaian untuk menyelesaikan campaign.'
                      : 'Menunggu konfirmasi bukti target dari Brand. Klaim reward akan terbuka setelah dikonfirmasi.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('pencapaian')}
                  className="ch-btn ch-btn-primary ch-btn-sm shrink-0"
                >
                  {isBrand ? 'Verifikasi Bukti Target' : 'Lihat Bukti Terkirim'}
                </button>
              </div>
            )}

            {/* Agency Read-Only Content Monitoring Banner */}
            {isAgency && (
              <div className="p-4 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] flex items-start gap-3 text-xs text-[#5D4C56]">
                <Info className="w-4 h-4 text-[#7A2E4D] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Pengunggahan konten, pengiriman ulang revisi, dan unggah bukti target KPI dilakukan langsung oleh akun
                  kreator (<strong className="text-[#30272D]">{collab.influencer.name}</strong>). Agency hanya dapat
                  memantau dan melihat progres di halaman ini.
                </p>
              </div>
            )}

            {/* EMPTY CONTENT STATE */}
            {!collab.contentUrl ? (
              canSubmitContent ? (
                <form onSubmit={handleSubmitContent} className="ch-card p-6 space-y-4">
                  <div>
                    <span className="ch-badge ch-badge-active mb-2">Tahap 1 · Pengiriman Konten</span>
                    <h2 className="text-lg font-extrabold text-[#30272D]">Kirim Konten / Draft Publikasi</h2>
                    <p className="text-xs text-[#695862] mt-1">
                      Masukkan tautan video/postingan beserta caption agar Brand dapat melakukan peninjauan.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                      Tautan Konten / Draft (TikTok, IG Reels, YouTube, Drive)
                    </label>
                    <input
                      type="url"
                      required
                      value={contentUrl}
                      onChange={(e) => setContentUrl(e.target.value)}
                      placeholder="https://tiktok.com/@username/video/..."
                      className="ch-input"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                      Caption & Catatan Kreator untuk Brand
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={contentCaption}
                      onChange={(e) => setContentCaption(e.target.value)}
                      placeholder="Tulis caption postingan, hashtag wajib, atau catatan pengerjaan..."
                      className="ch-textarea"
                    />
                  </div>

                  <button type="submit" disabled={submittingContent} className="ch-btn ch-btn-primary w-full py-3.5">
                    <Send className="w-4 h-4" />
                    {submittingContent ? 'Mengirim Konten...' : 'Kirim Konten ke Brand'}
                  </button>
                </form>
              ) : (
                <EmptyState
                  icon={Film}
                  title="Belum Ada Konten Dikirim"
                  description={
                    collab.status === 'PENDING'
                      ? 'Kolaborasi masih berstatus Pending. Konten dapat diunggah setelah kolaborasi disetujui (Berjalan).'
                      : `${collab.influencer.name} belum mengirimkan tautan draft atau publikasi untuk campaign ini.`
                  }
                />
              )
            ) : (
              /* SUBMITTED / REVISION_REQUESTED / APPROVED STATE */
              <div className="space-y-4">
                {/* Resubmit Form for Creator/Agency directly below Revision Alert for instant access */}
                {canSubmitContent && collab.status === 'REVISION_REQUESTED' && (
                  <form onSubmit={handleSubmitContent} className="ch-card p-6 space-y-4 !border-[#C87D87]">
                    <div>
                      <h3 className="font-extrabold text-[#30272D]">Kirim Ulang Konten Hasil Revisi</h3>
                      <p className="text-xs text-[#695862] mt-0.5">
                        Perbarui tautan dan caption Anda sesuai catatan revisi Brand di atas.
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                        Tautan Konten Revisi
                      </label>
                      <input
                        type="url"
                        required
                        value={contentUrl}
                        onChange={(e) => setContentUrl(e.target.value)}
                        className="ch-input"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                        Caption & Catatan Kreator (Terpisah dari Revisi Brand)
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={contentCaption}
                        onChange={(e) => setContentCaption(e.target.value)}
                        className="ch-textarea"
                      />
                    </div>
                    <button type="submit" disabled={submittingContent} className="ch-btn ch-btn-primary w-full">
                      <Send className="w-4 h-4" />
                      {submittingContent ? 'Mengirim Revisi...' : 'Kirim Ulang untuk Review Brand'}
                    </button>
                  </form>
                )}

                <div className="ch-card p-6 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {getCampaignPlatforms(collab.campaign).map((plat) => (
                        <span key={plat} className="ch-badge ch-badge-neutral">
                          {plat}
                        </span>
                      ))}
                      <StatusBadge status={collab.status} contentStatus={collab.contentStatus} />
                    </div>
                    <span className="text-xs text-[#695862]">Diperbarui {formatDateID(collab.updatedAt)}</span>
                  </div>

                  {/* Compact Directly Clickable Content Link Card (No static placeholder box) */}
                  <a
                    href={collab.contentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] hover:border-[#3D2430]/35 hover:bg-[#FFFDFC] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#F7D6D0] text-[#30272D] flex items-center justify-center shrink-0">
                        <Play className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold uppercase text-[#695862]">
                          Tautan Publikasi Kreator
                        </div>
                        <div className="text-sm font-bold text-[#7A2E4D] group-hover:underline truncate">
                          {collab.contentUrl}
                        </div>
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-[#7A2E4D] shrink-0" />
                  </a>

                  <div>
                    <h3 className="text-xs font-bold uppercase text-[#695862] mb-1">Caption & Catatan Kreator</h3>
                    <p className="text-sm text-[#30272D] bg-[#FAF0F2] p-4 rounded-2xl leading-relaxed whitespace-pre-line">
                      {collab.contentCaption || 'Tidak ada catatan caption.'}
                    </p>
                  </div>

                  {/* Brand Review Actions (Stage 1: Revision or Approve -> AWAITING_TARGET_PROOF) */}
                  {isBrand && collab.status === 'CONTENT_SUBMITTED' && (
                    <div className="pt-3 border-t border-[#EFDBE0] space-y-2.5">
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="button"
                          onClick={() => setRevModalOpen(true)}
                          className="ch-btn ch-btn-danger flex-1"
                        >
                          <AlertTriangle className="w-4 h-4" />
                          Minta Revisi
                        </button>
                        <button
                          type="button"
                          onClick={handleApproveContent}
                          disabled={approvingContent}
                          className="ch-btn ch-btn-primary flex-1"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {approvingContent ? 'Menyetujui...' : 'Setujui Konten (Lanjut ke Tahap Target)'}
                        </button>
                      </div>
                      <p className="text-[11px] text-[#695862] text-center">
                        Menyetujui konten memindahkan kolaborasi ke tahap kejar target KPI. Payout baru terbuka setelah bukti target dikonfirmasi.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PENCAPAIAN & BUKTI TARGET KPI */}
        {tab === 'pencapaian' && (
          <div key="pencapaian" className="space-y-4 animate-fade-up">
            {/* Stage 2: AWAITING_TARGET_PROOF */}
            {collab.status === 'AWAITING_TARGET_PROOF' && (
              <div className="space-y-4">
                {collab.targetRejectionNote && (
                  <div className="p-5 rounded-2xl bg-[#FFE4E6] border-[1.5px] border-[#FECDD3] space-y-1.5">
                    <div className="flex items-center gap-2 text-[#9F1239] font-extrabold text-sm">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      Catatan Penolakan Bukti Target dari Brand ({collab.campaign.brand.name})
                    </div>
                    <p className="text-sm text-[#881337] leading-relaxed">{collab.targetRejectionNote}</p>
                  </div>
                )}

                {canSubmitTargetProof ? (
                  <form onSubmit={handleSubmitTargetProof} className="ch-card p-6 space-y-5">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <span className="ch-badge ch-badge-active mb-1.5">Tahap 2 · Bukti Pencapaian Target KPI</span>
                        <h2 className="text-lg font-extrabold text-[#30272D]">Kirim Bukti Pencapaian Target</h2>
                        <p className="text-xs text-[#695862] mt-1">
                          Masukkan metrik aktual konten dan lampirkan tautan atau screenshot insight untuk diverifikasi oleh Brand.
                        </p>
                      </div>
                      <div className="px-3.5 py-2 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] text-right">
                        <div className="text-[10px] font-bold uppercase text-[#695862]">Target Campaign</div>
                        <div className="text-xs sm:text-sm font-extrabold text-[#30272D] tabular-nums">
                          {kpiSummaryLabel}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                          Views Aktual *
                        </label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={proofForm.achievedViews}
                          onChange={(e) => setProofForm({ ...proofForm, achievedViews: e.target.value })}
                          placeholder={String(collab.campaign.targetViews || 0)}
                          className="ch-input tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                          Likes Aktual
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={proofForm.achievedLikes}
                          onChange={(e) => setProofForm({ ...proofForm, achievedLikes: e.target.value })}
                          placeholder="5200"
                          className="ch-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                          Komentar
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={proofForm.achievedComments}
                          onChange={(e) => setProofForm({ ...proofForm, achievedComments: e.target.value })}
                          placeholder="340"
                          className="ch-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                          ER (%)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          value={proofForm.achievedEr}
                          onChange={(e) => setProofForm({ ...proofForm, achievedEr: e.target.value })}
                          placeholder={computedErPreview}
                          className="ch-input"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                        Tautan Bukti Insight / Postingan Publik
                      </label>
                      <input
                        type="url"
                        value={proofForm.targetProofUrl}
                        onChange={(e) => setProofForm({ ...proofForm, targetProofUrl: e.target.value })}
                        placeholder="https://drive.google.com/file/d/... atau tautan insight postingan"
                        className="ch-input"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                        Unggah Screenshot Insight (PNG/JPG, maks 3MB)
                      </label>
                      {proofForm.targetProofImage ? (
                        <div className="relative rounded-2xl border border-[#EFDBE0] overflow-hidden bg-[#FAF0F2] p-3">
                          <img
                            src={proofForm.targetProofImage}
                            alt="Pratinjau screenshot bukti KPI"
                            className="max-h-56 mx-auto rounded-xl object-contain"
                          />
                          <button
                            type="button"
                            onClick={() => setProofForm({ ...proofForm, targetProofImage: '' })}
                            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#30272D] text-white flex items-center justify-center hover:bg-[#4A3844]"
                            aria-label="Hapus screenshot"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center gap-1.5 p-5 rounded-2xl border-[1.5px] border-dashed border-[#E2B4BD] bg-[#FAF0F2]/60 hover:bg-[#FAF0F2] cursor-pointer transition-colors">
                          <Upload className="w-5 h-5 text-[#7A2E4D]" />
                          <span className="text-xs font-bold text-[#30272D]">
                            Pilih file screenshot insight dari perangkat Anda
                          </span>
                          <span className="text-[11px] text-[#695862]">
                            Minimal sertakan tautan bukti di atas atau unggah screenshot ini
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProofImageUpload}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                        Catatan Tambahan (Opsional)
                      </label>
                      <textarea
                        rows={2}
                        value={proofForm.targetProofNote}
                        onChange={(e) => setProofForm({ ...proofForm, targetProofNote: e.target.value })}
                        placeholder="Contoh: Target views tercapai dalam 48 jam setelah tayang."
                        className="ch-textarea"
                      />
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] flex items-center gap-2 text-xs text-[#695862]">
                      <Lock className="w-4 h-4 text-[#7A2E4D] shrink-0" />
                      Klaim Reward tetap terkunci sampai Brand mengonfirmasi bukti pencapaian target Anda.
                    </div>

                    <button type="submit" disabled={submittingProof} className="ch-btn ch-btn-primary w-full py-3.5">
                      <Send className="w-4 h-4" />
                      {submittingProof ? 'Mengirim Bukti Target...' : 'Kirim Bukti Target ke Brand'}
                    </button>
                  </form>
                ) : (
                  <div className="ch-card p-6 space-y-3">
                    <div className="flex items-center gap-2 text-[#1E40AF] font-extrabold text-sm">
                      <Target className="w-4 h-4" />
                      Menunggu Bukti Pencapaian Target dari {collab.influencer.name}
                    </div>
                    <p className="text-sm text-[#4A4A4A]">
                      {isAgency ? (
                        <>
                          Konten telah disetujui Brand. Pengunggahan bukti pencapaian (
                          <strong className="tabular-nums">{formatCampaignKpiSummary(collab.campaign)}</strong>)
                          dilakukan langsung oleh akun kreator (<strong>{collab.influencer.name}</strong>). Agency hanya
                          memantau progres dan dapat mengklaim komisi setelah dikonfirmasi Brand.
                        </>
                      ) : (
                        <>
                          Konten telah disetujui. Kreator sedang mengejar{' '}
                          <strong className="tabular-nums">{formatCampaignKpiSummary(collab.campaign)}</strong> dan
                          akan mengunggah bukti pencapaian di sini untuk Anda verifikasi.
                        </>
                      )}
                    </p>
                    <div className="p-3 rounded-2xl bg-[#FAF0F2] text-xs text-[#695862] flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#7A2E4D] shrink-0" />
                      {isAgency
                        ? 'Klaim komisi masih terkunci hingga bukti target yang diunggah kreator dikonfirmasi Brand.'
                        : 'Pencairan reward masih terkunci hingga bukti target dikonfirmasi.'}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Stage 1 / Pending Locked State */}
            {!['AWAITING_TARGET_PROOF', 'TARGET_PROOF_SUBMITTED', 'COMPLETED'].includes(collab.status) && (
              <div className="ch-card p-6 space-y-3">
                <div>
                  <span className="text-xs font-bold text-[#695862]">{collab.campaign.brand.name}</span>
                  <h2 className="text-xl font-extrabold text-[#30272D]">{collab.campaign.title}</h2>
                </div>
                <div className="p-5 rounded-2xl bg-[#FAF0F2] text-sm text-[#695862] flex items-start gap-3">
                  <Lock className="w-5 h-5 text-[#7A2E4D] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#30272D]">Tahap Target KPI & Payout Belum Terbuka</div>
                    <p className="text-xs mt-1">
                      Pengiriman bukti pencapaian ({formatCampaignKpiSummary(collab.campaign)}) akan terbuka setelah
                      konten disetujui oleh Brand pada tab Konten.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Stage 3 (TARGET_PROOF_SUBMITTED) & COMPLETED */}
            {['TARGET_PROOF_SUBMITTED', 'COMPLETED'].includes(collab.status) && (
              <div className="ch-card p-6 space-y-5">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <span className="text-xs font-bold text-[#695862]">{collab.campaign.brand.name}</span>
                    <h2 className="text-xl font-extrabold text-[#30272D]">{collab.campaign.title}</h2>
                  </div>
                  <StatusBadge status={collab.status} contentStatus={collab.contentStatus} />
                </div>

                {/* 4 Integrated KPI Metric Boxes (Target comparison built directly inside each box) */}
                {(() => {
                  const metricCards = [
                    {
                      key: 'views',
                      label: 'Views',
                      icon: Eye,
                      achievedText: formatKpiValue(actualViews),
                      evalResult: evaluateKpiMetric(actualViews, collab.campaign.targetViews),
                      bgClass: 'bg-[#FAF0F2]',
                      labelClass: 'text-[#695862]',
                    },
                    {
                      key: 'likes',
                      label: 'Likes',
                      icon: Heart,
                      achievedText: formatKpiValue(actualLikes),
                      evalResult: evaluateKpiMetric(actualLikes, collab.campaign.targetLikes),
                      bgClass: 'bg-[#FAF0F2]',
                      labelClass: 'text-[#695862]',
                    },
                    {
                      key: 'comments',
                      label: 'Komentar',
                      icon: MessageCircle,
                      achievedText: formatKpiValue(actualComments),
                      evalResult: evaluateKpiMetric(actualComments, collab.campaign.targetComments),
                      bgClass: 'bg-[#FAF0F2]',
                      labelClass: 'text-[#695862]',
                    },
                    {
                      key: 'er',
                      label: 'ER Tercapai',
                      icon: Share2,
                      achievedText: formatKpiValue(actualEr, true),
                      evalResult: evaluateKpiMetric(actualEr, collab.campaign.targetEr, { isPercent: true }),
                      bgClass: 'bg-[#F7D6D0]/70',
                      labelClass: 'text-[#30272D]',
                    },
                  ];

                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {metricCards.map((m) => {
                        const Icon = m.icon;
                        const ev = m.evalResult;
                        return (
                          <div key={m.key} className={`p-4 rounded-2xl flex flex-col justify-between gap-2 ${m.bgClass}`}>
                            <div>
                              <div className={`flex items-center gap-1.5 text-xs font-bold ${m.labelClass}`}>
                                <Icon className="w-3.5 h-3.5 text-[#7A2E4D] shrink-0" />
                                <span>{m.label}</span>
                              </div>
                              <div className="mt-1.5 flex items-baseline gap-1 flex-wrap tabular-nums">
                                <span className="text-xl font-extrabold text-[#30272D] leading-none">
                                  {m.achievedText}
                                </span>
                                {ev.hasTarget && (
                                  <span className="text-xs text-[#7A6670] font-normal">
                                    / {ev.targetFormatted}
                                  </span>
                                )}
                              </div>
                            </div>

                            {ev.hasTarget ? (
                              <div className="space-y-1">
                                <div className="w-full h-1 rounded-full bg-[#E2B4BD]/50 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-[width] duration-500 ease-out ${ev.barClass}`}
                                    style={{ width: `${ev.barPct}%` }}
                                  />
                                </div>
                                <div className={`text-[11px] font-bold leading-tight tabular-nums ${ev.textClass}`}>
                                  {ev.statusText}
                                </div>
                              </div>
                            ) : (
                              <div className="text-[11px] font-medium text-[#8C7680] leading-tight">
                                Tanpa target
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                {/* Submitted Proof Evidence (URL, Screenshot, Note) */}
                {(collab.targetProofUrl || collab.targetProofImage || collab.targetProofNote) && (
                  <div className="p-4 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] space-y-2.5">
                    <div className="text-xs font-extrabold uppercase tracking-wide text-[#695862]">
                      Lampiran Bukti Pencapaian Target
                    </div>
                    {collab.targetProofUrl && (
                      <a
                        href={collab.targetProofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#7A2E4D] hover:underline break-all"
                      >
                        {collab.targetProofUrl}
                        <ExternalLink className="w-4 h-4 shrink-0" />
                      </a>
                    )}
                    {collab.targetProofImage && (
                      <img
                        src={collab.targetProofImage}
                        alt="Screenshot bukti pencapaian KPI"
                        className="w-full max-h-72 object-contain rounded-xl border border-[#EFDBE0] bg-white p-2"
                      />
                    )}
                    {collab.targetProofNote && (
                      <p className="text-xs text-[#4A4A4A]">
                        <strong>Catatan Kreator:</strong> {collab.targetProofNote}
                      </p>
                    )}
                  </div>
                )}

                {/* Brand Target Verification Actions */}
                {isBrand && collab.status === 'TARGET_PROOF_SUBMITTED' && (
                  <div className="pt-3 border-t border-[#EFDBE0] space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRejectProofOpen(true)}
                        className="ch-btn ch-btn-danger flex-1"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Minta Bukti Ulang
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmTarget}
                        disabled={confirmingTarget}
                        className="ch-btn ch-btn-primary flex-1"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {confirmingTarget ? 'Mengonfirmasi...' : 'Konfirmasi Target Tercapai & Selesaikan'}
                      </button>
                    </div>
                    <p className="text-[11px] text-[#695862] text-center">
                      Setelah dikonfirmasi, status kolaborasi menjadi Selesai dan kreator dapat mengklaim reward.
                    </p>
                  </div>
                )}

                {/* Locked notice for Influencer/Agency while awaiting Brand confirmation */}
                {!isBrand && collab.status === 'TARGET_PROOF_SUBMITTED' && (
                  <div className="p-4 rounded-2xl bg-[#FEF3C7]/70 border border-[#FDE68A] flex items-center gap-3 text-xs text-[#92400E]">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>
                      <strong>Menunggu Konfirmasi Brand:</strong> Klaim Reward akan terbuka otomatis segera setelah{' '}
                      {collab.campaign.brand.name} mengonfirmasi bukti target Anda.
                    </span>
                  </div>
                )}

                {/* Payout CTA strictly unlocked ONLY when COMPLETED */}
                {collab.status === 'COMPLETED' && (isInfluencer || isAgency) && (
                  <div className="pt-3 border-t border-[#EFDBE0] flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <div className="text-xs font-bold text-[#695862]">
                        Status Pencairan {isAgency ? 'Komisi' : 'Reward'}
                      </div>
                      <div className="text-sm font-extrabold text-[#30272D]">
                        {myPayout ? `Sudah Diklaim · ${myPayout.transactionCode}` : 'Reward Siap Diklaim!'}
                      </div>
                    </div>
                    {myPayout ? (
                      <Link to={`/payout/receipt/${myPayout.id}`} className="ch-btn ch-btn-secondary">
                        <Receipt className="w-4 h-4" />
                        Lihat Bukti Transaksi
                      </Link>
                    ) : (
                      <Link to={`/payout/claim/${collab.id}`} className="ch-btn ch-btn-berry">
                        <Wallet className="w-4 h-4" />
                        Klaim {isAgency ? 'Komisi Agency' : 'Reward Sekarang'}
                      </Link>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Brand Comparison across creators in same campaign */}
            {isBrand && siblings.length > 0 && (
              <div className="ch-card p-6 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="font-extrabold text-[#30272D]">Performa Kreator pada Campaign Ini</h3>
                  <Link
                    to={`/brand/campaigns/${collab.campaignId}/content`}
                    className="text-xs font-bold text-[#7A2E4D] hover:underline"
                  >
                    Buka Pusat Konten →
                  </Link>
                </div>
                <div className="divide-y divide-[#EFDBE0]">
                  {siblings.map((s) => {
                    const sViews = s.achievedViews || s.views || 0;
                    const tViews = Number(collab.campaign.targetViews || 0);
                    const sViewsEval = evaluateKpiMetric(sViews, tViews);
                    return (
                      <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <Link to={`/monitor/${s.id}`} className="font-bold text-sm text-[#30272D] hover:underline">
                            {s.influencer.name}
                          </Link>
                          <div className="text-xs text-[#695862]">
                            {s.agency ? s.agency.name : 'Independent'}
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="text-xs font-bold text-[#30272D]">
                            {sViewsEval.hasTarget
                              ? `${formatKpiValue(sViews)} / ${sViewsEval.targetFormatted} (${sViewsEval.pct}%)`
                              : `${formatKpiValue(sViews)} views · Tanpa target`}
                          </div>
                          <div className="mt-1">
                            <StatusBadge status={s.status} contentStatus={s.contentStatus} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Brand Revision Modal (Feature 3) */}
      <Modal
        open={revModalOpen}
        onClose={() => setRevModalOpen(false)}
        title="Minta Revisi Konten"
        subtitle="Catatan revisi disimpan terpisah dari caption kreator dan langsung ditampilkan di halaman kreator."
      >
        <form onSubmit={handleRequestRevision} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
              Catatan Revisi dari Brand (Wajib)
            </label>
            <textarea
              rows={4}
              required
              value={brandRevisionNote}
              onChange={(e) => setBrandRevisionNote(e.target.value)}
              placeholder="Contoh: Mohon perjelas pencahayaan pada detik ke-5 dan tambahkan kode promo di caption."
              className="ch-textarea"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRevModalOpen(false)} className="ch-btn ch-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={requestingRev} className="ch-btn ch-btn-danger">
              {requestingRev ? 'Mengirim...' : 'Kirim Permintaan Revisi'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Brand Reject Target Proof Modal (Feature 4) */}
      <Modal
        open={rejectProofOpen}
        onClose={() => setRejectProofOpen(false)}
        title="Minta Bukti Target Ulang"
        subtitle="Status akan kembali ke Menunggu Bukti Target agar kreator dapat memperbarui data atau lampirannya."
      >
        <form onSubmit={handleRejectTargetProof} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
              Catatan Penolakan Bukti Target (Wajib)
            </label>
            <textarea
              rows={4}
              required
              value={targetRejectionNote}
              onChange={(e) => setTargetRejectionNote(e.target.value)}
              placeholder="Contoh: Screenshot belum menampilkan tanggal publikasi dan jumlah views secara lengkap."
              className="ch-textarea"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRejectProofOpen(false)} className="ch-btn ch-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={rejectingProof} className="ch-btn ch-btn-danger">
              {rejectingProof ? 'Mengirim...' : 'Minta Bukti Ulang'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
