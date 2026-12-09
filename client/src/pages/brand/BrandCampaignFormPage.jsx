import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Globe,
  Lock,
  Save,
  Sparkles,
  Camera,
  Video,
  Youtube,
  MessageSquare,
  Copy,
  RefreshCw,
  UserPlus,
  Search,
  Check,
  CheckCircle2,
  Send,
  Link2,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { CATEGORIES, formatCompactNumber, formatRupiah, getCampaignPlatforms } from '../../lib/format';
import Avatar from '../../components/Avatar';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';

const PLATFORM_CARDS = [
  {
    value: 'Instagram',
    label: 'Instagram',
    icon: Camera,
    deliverables: ['1x IG Reels (30-45 detik)', '3x IG Story + Link', '1x IG Feed Carousel', '1x IG Reels + 2x Story'],
  },
  {
    value: 'TikTok',
    label: 'TikTok',
    icon: Video,
    deliverables: ['1x TikTok Video (45-60 detik)', '1x TikTok Video + Keranjang Kuning', '2x TikTok Video Series', '1x TikTok Live 30 Menit'],
  },
  {
    value: 'YouTube',
    label: 'YouTube',
    icon: Youtube,
    deliverables: ['1x Dedicated YouTube Review (8-10 menit)', '1x YouTube Short', '1x Segment Integrasi (90 detik)'],
  },
  {
    value: 'X',
    label: 'X / Twitter',
    icon: MessageSquare,
    deliverables: ['1x Thread X (5-7 Tweet) + Foto', '2x Postingan X + Link Produk', '1x Quote & Repost Campaign'],
  },
];

const FIXED_PRESETS = [
  { label: 'Rp500 rb', value: 500000 },
  { label: 'Rp1 jt', value: 1000000 },
  { label: 'Rp2,5 jt', value: 2500000 },
  { label: 'Rp5 jt', value: 5000000 },
  { label: 'Rp10 jt', value: 10000000 },
];

const RANGED_PRESETS = [
  { label: 'Rp500 rb – Rp1,5 jt', min: 500000, max: 1500000 },
  { label: 'Rp1,5 jt – Rp3 jt', min: 1500000, max: 3000000 },
  { label: 'Rp3 jt – Rp5 jt', min: 3000000, max: 5000000 },
];

export default function BrandCampaignFormPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const isEdit = Boolean(id);

  const [visibility, setVisibility] = useState(
    searchParams.get('visibility') === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC'
  );
  const [title, setTitle] = useState('');
  const [brief, setBrief] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [platforms, setPlatforms] = useState(['TikTok']);
  const [deliverables, setDeliverables] = useState('');
  const [minFollowers, setMinFollowers] = useState(25000);
  const [minEr, setMinEr] = useState(4.0);
  const [targetViews, setTargetViews] = useState(80000);
  const [targetLikes, setTargetLikes] = useState(0);
  const [targetComments, setTargetComments] = useState(0);
  const [targetEr, setTargetEr] = useState(0);

  // Feature 1: Interactive Pricing Scheme
  const [pricingType, setPricingType] = useState('FIXED');
  const [rewardAmount, setRewardAmount] = useState(2500000);
  const [rewardMin, setRewardMin] = useState(1500000);
  const [rewardMax, setRewardMax] = useState(3000000);
  const [allowNegotiateUp, setAllowNegotiateUp] = useState(false);

  const [deadline, setDeadline] = useState('2026-12-30');
  const [status, setStatus] = useState('OPEN');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  // Feature 7: Private Campaign Access & Batch Invite state
  const [savedCampaign, setSavedCampaign] = useState(null);
  const [privateModalOpen, setPrivateModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [creators, setCreators] = useState([]);
  const [creatorSearch, setCreatorSearch] = useState('');
  const [selectedCreatorIds, setSelectedCreatorIds] = useState([]);
  const [sendingBatch, setSendingBatch] = useState(false);

  const loadCampaign = async () => {
    if (!isEdit) return;
    try {
      const res = await apiFetch(`/campaigns/${id}`);
      const c = res.campaign;
      setSavedCampaign(c);
      setVisibility(c.visibility);
      setTitle(c.title);
      setBrief(c.brief);
      setCategory(c.category);
      const loadedPlats = getCampaignPlatforms(c);
      setPlatforms(loadedPlats.length > 0 ? loadedPlats : ['TikTok']);
      setDeliverables(c.deliverables);
      setMinFollowers(c.minFollowers);
      setMinEr(c.minEr);
      setTargetViews(c.targetViews ?? 0);
      setTargetLikes(c.targetLikes ?? 0);
      setTargetComments(c.targetComments ?? 0);
      setTargetEr(c.targetEr ?? 0);
      setPricingType(c.pricingType || 'FIXED');
      setRewardAmount(c.rewardAmount);
      setRewardMin(c.rewardMin ?? c.rewardAmount);
      setRewardMax(c.rewardMax ?? c.rewardAmount);
      setAllowNegotiateUp(Boolean(c.allowNegotiateUp));
      setDeadline(new Date(c.deadline).toISOString().slice(0, 10));
      setStatus(c.status);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCampaign();
  }, [id, isEdit]);

  const loadCreatorsForInvite = async (q = '') => {
    try {
      const res = await apiFetch(`/users/creators?q=${encodeURIComponent(q)}`);
      setCreators(res.creators || []);
    } catch {
      setCreators([]);
    }
  };

  const openPrivateInviteModal = (campObj) => {
    if (campObj) setSavedCampaign(campObj);
    setSelectedCreatorIds([]);
    setCreatorSearch('');
    setPrivateModalOpen(true);
    loadCreatorsForInvite('');
  };

  const handleDeliverableChip = (chipText) => {
    setDeliverables((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return chipText;
      if (trimmed.toLowerCase().includes(chipText.toLowerCase())) return trimmed;
      return `${trimmed} + ${chipText}`;
    });
  };

  const togglePlatform = (val) => {
    setPlatforms((prev) => {
      if (prev.includes(val)) {
        if (prev.length <= 1) {
          showToast('Minimal 1 platform harus dipilih untuk campaign.', 'error');
          return prev;
        }
        return prev.filter((p) => p !== val);
      }
      return [...prev, val];
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (platforms.length === 0) {
      showToast('Pilih minimal 1 platform untuk campaign ini.', 'error');
      return;
    }
    if (pricingType === 'RANGED' && Number(rewardMax) < Number(rewardMin)) {
      showToast('Harga maksimum harus lebih besar atau sama dengan harga minimum.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        visibility,
        title,
        brief,
        category,
        platforms,
        platform: platforms.join(' · '),
        deliverables,
        minFollowers: Math.max(0, Number(minFollowers) || 0),
        minEr: Math.max(0, Number(minEr) || 0),
        targetViews: Math.max(0, Number(targetViews) || 0),
        targetLikes: Math.max(0, Number(targetLikes) || 0),
        targetComments: Math.max(0, Number(targetComments) || 0),
        targetEr: Math.max(0, Number(targetEr) || 0),
        pricingType,
        rewardAmount: pricingType === 'FIXED' ? Number(rewardAmount) : Number(rewardMax),
        rewardMin: pricingType === 'RANGED' ? Number(rewardMin) : Number(rewardAmount),
        rewardMax: pricingType === 'RANGED' ? Number(rewardMax) : Number(rewardAmount),
        allowNegotiateUp: pricingType === 'RANGED' ? allowNegotiateUp : false,
        deadline,
        ...(isEdit ? { status } : {}),
      };

      const res = isEdit
        ? await apiFetch(`/campaigns/${id}`, { method: 'PUT', body: payload })
        : await apiFetch('/campaigns', { method: 'POST', body: payload });

      showToast(res.message);

      if (!isEdit && res.campaign) {
        openPrivateInviteModal(res.campaign);
      } else if (isEdit) {
        await loadCampaign();
      } else {
        navigate('/brand/monitor');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const inviteUrl = savedCampaign?.inviteToken
    ? `${window.location.origin}/campaigns/invite/${savedCampaign.inviteToken}`
    : '';

  const handleCopyInviteLink = () => {
    if (!inviteUrl) return;
    navigator.clipboard?.writeText(inviteUrl);
    setCopiedLink(true);
    showToast('Tautan undangan campaign disalin!');
    setTimeout(() => setCopiedLink(false), 1600);
  };

  const handleRegenerateOrToggleToken = async ({ regenerate = false, inviteLinkActive } = {}) => {
    if (!savedCampaign) return;
    setRegenerating(true);
    try {
      const res = await apiFetch(`/campaigns/${savedCampaign.id}/invite-token/regenerate`, {
        method: 'POST',
        body: { regenerate, ...(typeof inviteLinkActive === 'boolean' ? { inviteLinkActive } : {}) },
      });
      setSavedCampaign((prev) => ({ ...prev, ...res.campaign }));
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRegenerating(false);
    }
  };

  const toggleCreatorSelection = (cid) => {
    setSelectedCreatorIds((prev) =>
      prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid]
    );
  };

  const handleSendBatchInvites = async () => {
    if (!savedCampaign || selectedCreatorIds.length === 0) return;
    setSendingBatch(true);
    try {
      const res = await apiFetch(`/campaigns/${savedCampaign.id}/invitations/batch`, {
        method: 'POST',
        body: { influencerIds: selectedCreatorIds },
      });
      showToast(res.message);
      setSelectedCreatorIds([]);
      if (isEdit) {
        await loadCampaign();
        setPrivateModalOpen(false);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingBatch(false);
    }
  };

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat data campaign...</div>;

  const selectedPlatformCards = PLATFORM_CARDS.filter((p) => platforms.includes(p.value));
  const combinedDeliverableChips = selectedPlatformCards.flatMap((p) => p.deliverables);
  const alreadyInvitedIds = new Set((savedCampaign?.collaborations || []).map((c) => c.influencerId));

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
          <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
          Kembali
        </button>
        <span className="ch-badge ch-badge-active">
          {isEdit ? 'Edit Campaign' : visibility === 'PUBLIC' ? 'Campaign Public' : 'Campaign Private'}
        </span>
      </div>

      <div className="ch-card p-6 sm:p-7">
        <h1 className="text-2xl font-extrabold text-[#30272D]">
          {isEdit ? 'Edit & Kelola Campaign' : 'Buat Campaign Baru'}
        </h1>
        <p className="text-sm text-[#695862] mt-1">
          {visibility === 'PUBLIC'
            ? 'Campaign Public langsung muncul di halaman Discovery Influencer & Agency.'
            : 'Campaign Private bersifat Invite-Only, tersembunyi dari Discovery, dan memiliki tautan undangan khusus.'}
        </p>

        {/* Visibility Switcher (Public vs Private) */}
        <div className="grid grid-cols-2 gap-3 mt-5">
          <button
            type="button"
            onClick={() => setVisibility('PUBLIC')}
            className={`p-4 rounded-2xl border text-left transition-all duration-150 active:scale-[0.98] ${
              visibility === 'PUBLIC'
                ? 'border-[#30272D] bg-[#F7D6D0]/55'
                : 'border-[#EFDBE0] bg-white hover:border-[#3D2430]/35 hover:bg-[#FFFDFC]'
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-sm text-[#30272D]">
              <Globe className="w-4 h-4 text-[#7A2E4D]" />
              Public Campaign
            </div>
            <p className="text-xs text-[#695862] mt-1">Terbuka untuk pengajuan kreator & rekomendasi agency.</p>
          </button>

          <button
            type="button"
            onClick={() => setVisibility('PRIVATE')}
            className={`p-4 rounded-2xl border text-left transition-all duration-150 active:scale-[0.98] ${
              visibility === 'PRIVATE'
                ? 'border-[#30272D] bg-[#F7D6D0]/55'
                : 'border-[#EFDBE0] bg-white hover:border-[#3D2430]/35 hover:bg-[#FFFDFC]'
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-sm text-[#30272D]">
              <Lock className="w-4 h-4 text-[#7A2E4D]" />
              Private (Invite-Only)
            </div>
            <p className="text-xs text-[#695862] mt-1">Hanya untuk talent undangan atau pemilik tautan privat.</p>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Judul Campaign</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Peluncuran Lip Serum GlowSkin 2026"
              className="ch-input"
            />
          </div>

          {/* Multi-Select Platform Picker (1, 2, 3, or ALL platforms) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <label className="block text-xs font-bold text-[#695862] uppercase">Platform Campaign</label>
                <span className="px-2.5 py-0.5 rounded-full bg-[#F7D6D0] text-[#30272D] text-[11px] font-extrabold tabular-nums">
                  {platforms.length} Platform Dipilih
                </span>
              </div>
              <span className="text-[11px] font-medium text-[#695862]">
                Bisa memilih lebih dari 1 platform sekaligus
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {PLATFORM_CARDS.map((p) => {
                const Icon = p.icon;
                const active = platforms.includes(p.value);
                return (
                  <button
                    key={p.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => togglePlatform(p.value)}
                    className={`relative p-3 rounded-2xl border flex items-center justify-center gap-2 text-xs font-extrabold transition-all duration-150 active:scale-[0.98] ${
                      active
                        ? 'bg-[#30272D] text-white border-[#30272D]'
                        : 'bg-white text-[#30272D] border-[#EFDBE0] hover:border-[#30272D]/40 hover:bg-[#FFFDFC]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F7D6D0]' : 'text-[#7A2E4D]'}`} />
                    <span className="truncate">{p.label}</span>
                    {active && (
                      <span className="w-4 h-4 rounded-full bg-[#F7D6D0] text-[#30272D] flex items-center justify-center shrink-0 animate-pop-in">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Quick-Pick Deliverables Chips across ALL selected platforms */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#695862] uppercase">
              Deliverables (Keluaran Konten)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {combinedDeliverableChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleDeliverableChip(chip)}
                  className="ch-chip text-xs py-1.5 px-3"
                >
                  + {chip}
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={deliverables}
              onChange={(e) => setDeliverables(e.target.value)}
              placeholder={`Klik chip di atas atau tulis keluaran untuk ${selectedPlatformCards
                .map((p) => p.label)
                .join(', ')}...`}
              className="ch-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Kategori / Niche</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="ch-select">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Tenggat Waktu (Deadline)</label>
              <input
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="ch-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Brief & Arahan Konten</label>
            <textarea
              rows={4}
              required
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="Jelaskan pesan kunci produk, gaya konten yang diharapkan, dan CTA..."
              className="ch-textarea"
            />
          </div>

          {/* Feature 1: Interactive Pricing Scheme Selector */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] space-y-4">
            <div>
              <label className="block text-xs font-extrabold text-[#30272D] uppercase">
                Skema Harga & Anggaran Campaign
              </label>
              <p className="text-xs text-[#695862] mt-0.5">
                Pilih harga tetap atau rentang anggaran yang dapat ditawar oleh kreator.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPricingType('FIXED')}
                className={`p-3.5 rounded-2xl border text-left transition-all duration-150 active:scale-[0.98] ${
                  pricingType === 'FIXED'
                    ? 'bg-white border-[#30272D] ring-1 ring-[#30272D]/15'
                    : 'bg-white/70 border-[#EFDBE0] hover:border-[#3D2430]/35'
                }`}
              >
                <div className="font-extrabold text-sm text-[#30272D]">Harga Tetap (Fixed Price)</div>
                <p className="text-[11px] text-[#695862] mt-0.5">Nominal tunggal pasti untuk setiap kreator.</p>
              </button>

              <button
                type="button"
                onClick={() => setPricingType('RANGED')}
                className={`p-3.5 rounded-2xl border text-left transition-all duration-150 active:scale-[0.98] ${
                  pricingType === 'RANGED'
                    ? 'bg-white border-[#30272D] ring-1 ring-[#30272D]/15'
                    : 'bg-white/70 border-[#EFDBE0] hover:border-[#3D2430]/35'
                }`}
              >
                <div className="font-extrabold text-sm text-[#30272D]">Rentang Harga / Bisa Ditawar</div>
                <p className="text-[11px] text-[#695862] mt-0.5">Kreator dapat mengajukan sesuai Rate Card dalam rentang.</p>
              </button>
            </div>

            {pricingType === 'FIXED' ? (
              <div key="fixed" className="space-y-2.5 animate-fade-up">
                <div className="flex flex-wrap gap-1.5">
                  {FIXED_PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setRewardAmount(p.value)}
                      className={`ch-chip text-xs py-1.5 px-3 ${
                        Number(rewardAmount) === p.value ? 'ch-chip-active' : ''
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                    Nominal Reward Kustom (IDR)
                  </label>
                  <input
                    type="number"
                    min={100000}
                    step={50000}
                    required
                    value={rewardAmount}
                    onChange={(e) => setRewardAmount(e.target.value)}
                    className="ch-input tabular-nums font-bold"
                  />
                </div>
              </div>
            ) : (
              <div key="ranged" className="space-y-3 animate-fade-up">
                <div className="flex flex-wrap gap-1.5">
                  {RANGED_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setRewardMin(p.min);
                        setRewardMax(p.max);
                      }}
                      className={`ch-chip text-xs py-1.5 px-3 ${
                        Number(rewardMin) === p.min && Number(rewardMax) === p.max ? 'ch-chip-active' : ''
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                      Harga Minimum (IDR)
                    </label>
                    <input
                      type="number"
                      min={100000}
                      step={50000}
                      required
                      value={rewardMin}
                      onChange={(e) => setRewardMin(e.target.value)}
                      className="ch-input tabular-nums font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                      Harga Maksimum (IDR)
                    </label>
                    <input
                      type="number"
                      min={Number(rewardMin) || 100000}
                      step={50000}
                      required
                      value={rewardMax}
                      onChange={(e) => setRewardMax(e.target.value)}
                      className="ch-input tabular-nums font-bold"
                    />
                  </div>
                </div>
                <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-white border border-[#EFDBE0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowNegotiateUp}
                    onChange={(e) => setAllowNegotiateUp(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#30272D]"
                  />
                  <span className="text-xs font-semibold text-[#30272D] leading-snug">
                    Izinkan kreator menawar harga lebih tinggi dari batas maksimal ({formatRupiah(rewardMax)})
                  </span>
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Min. Followers Kreator</label>
              <input
                type="number"
                min={0}
                required
                value={minFollowers}
                onChange={(e) => setMinFollowers(e.target.value)}
                className="ch-input tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Min. ER Profil Kreator (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                required
                value={minEr}
                onChange={(e) => setMinEr(e.target.value)}
                className="ch-input tabular-nums"
              />
            </div>
          </div>

          {/* Target Multi-KPI Konten (0 Diperbolehkan) */}
          <div className="p-4 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-extrabold text-[#30272D] uppercase tracking-wide">
                Target KPI Konten
              </label>
              <span className="text-[11px] font-semibold text-[#695862]">
                Isi <strong className="text-[#30272D]">0</strong> pada metrik yang tidak ditargetkan.
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Target Views</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={targetViews}
                  onChange={(e) => setTargetViews(e.target.value)}
                  className="ch-input !bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Target Likes</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={targetLikes}
                  onChange={(e) => setTargetLikes(e.target.value)}
                  className="ch-input !bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Target Komentar</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={targetComments}
                  onChange={(e) => setTargetComments(e.target.value)}
                  className="ch-input !bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Target ER (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  required
                  value={targetEr}
                  onChange={(e) => setTargetEr(e.target.value)}
                  className="ch-input !bg-white tabular-nums"
                />
              </div>
            </div>
          </div>

          {isEdit && (
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Status Pendaftaran</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="ch-select">
                <option value="OPEN">OPEN — Terbuka untuk kolaborasi</option>
                <option value="CLOSED">CLOSED — Ditutup sementara</option>
              </select>
            </div>
          )}

          <div className="pt-3 flex justify-end gap-2.5">
            <button type="button" onClick={() => navigate(-1)} className="ch-btn ch-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={saving} className="ch-btn ch-btn-primary">
              {isEdit ? <Save className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              {saving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Terbitkan Campaign'}
            </button>
          </div>
        </form>
      </div>

      {/* Edit Mode Campaign Invite Link & Talent Invitations Card (For BOTH Public & Private!) */}
      {isEdit && savedCampaign && (
        <div className="ch-card p-6 space-y-5 animate-fade-up">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                {savedCampaign.visibility === 'PRIVATE' ? (
                  <Lock className="w-4 h-4 text-[#7A2E4D]" />
                ) : (
                  <Link2 className="w-4 h-4 text-[#7A2E4D]" />
                )}
                <h2 className="text-lg font-extrabold text-[#30272D]">
                  {savedCampaign.visibility === 'PRIVATE'
                    ? 'Akses & Undangan Campaign Private'
                    : 'Tautan Undangan & Akses Campaign'}
                </h2>
              </div>
              <p className="text-xs text-[#695862] mt-0.5">
                {savedCampaign.visibility === 'PRIVATE'
                  ? 'Bagikan tautan privat kepada kreator/agency terpilih atau undang talent langsung dari direktori.'
                  : 'Bagikan tautan undangan langsung ke kreator/agency mana pun atau undang talent dari direktori.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openPrivateInviteModal(savedCampaign)}
              className="ch-btn ch-btn-primary ch-btn-sm"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Tambah Talent
            </button>
          </div>

          {/* Share Link Box */}
          <div className="p-4 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-[#30272D] inline-flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[#7A2E4D]" />
                {savedCampaign.visibility === 'PRIVATE'
                  ? 'Tautan Undangan Khusus Private'
                  : 'Tautan Undangan Langsung Campaign'}
              </span>
              <span className={`ch-badge ${savedCampaign.inviteLinkActive ? 'ch-badge-done' : 'ch-badge-neutral'}`}>
                {savedCampaign.inviteLinkActive ? 'Tautan Aktif' : 'Tautan Nonaktif'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                className="ch-input py-2.5 text-xs font-mono bg-white flex-1"
              />
              <button
                type="button"
                onClick={handleCopyInviteLink}
                className={`ch-btn ch-btn-sm shrink-0 ${
                  copiedLink ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]' : 'ch-btn-primary'
                }`}
              >
                {copiedLink ? (
                  <span className="inline-flex items-center gap-1.5 animate-pop-in">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tersalin
                  </span>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin Tautan
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
              <button
                type="button"
                disabled={regenerating}
                onClick={() =>
                  handleRegenerateOrToggleToken({
                    regenerate: false,
                    inviteLinkActive: !savedCampaign.inviteLinkActive,
                  })
                }
                className="ch-btn ch-btn-secondary ch-btn-sm"
              >
                {savedCampaign.inviteLinkActive ? 'Nonaktifkan Tautan' : 'Aktifkan Tautan'}
              </button>
              <button
                type="button"
                disabled={regenerating}
                onClick={() => handleRegenerateOrToggleToken({ regenerate: true })}
                className="ch-btn ch-btn-secondary ch-btn-sm"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                Buat Ulang Tautan
              </button>
            </div>
          </div>

          {/* Currently Invited / Enrolled Talents */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase text-[#695862]">
              Talent Terundang ({savedCampaign.collaborations?.length || 0})
            </h3>
            {savedCampaign.collaborations?.length > 0 ? (
              <div className="divide-y divide-[#EFDBE0] border border-[#EFDBE0] rounded-2xl overflow-hidden bg-white">
                {savedCampaign.collaborations.map((col) => (
                  <div key={col.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={col.influencer.avatarUrl} initials={col.influencer.avatarInitials} name={col.influencer.name} size="sm" seed={col.influencer.id} />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#30272D] truncate">{col.influencer.name}</div>
                        <div className="text-xs text-[#695862]">
                          {col.agency ? col.agency.name : 'Independent'} · {formatRupiah(col.agreedReward)}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={col.status} contentStatus={col.contentStatus} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#695862]">Belum ada talent yang diundang ke campaign ini.</p>
            )}
          </div>
        </div>
      )}

      {/* Post-Create / Batch Invite Modal (Works for BOTH Public & Private campaigns) */}
      <Modal
        open={privateModalOpen}
        onClose={() => {
          setPrivateModalOpen(false);
          if (!isEdit) navigate('/brand/monitor');
        }}
        title={
          isEdit
            ? 'Tambah & Undang Talent ke Campaign'
            : savedCampaign?.visibility === 'PRIVATE'
            ? 'Campaign Private Berhasil Dibuat — Undang Talent Sekarang'
            : 'Campaign Berhasil Diterbitkan — Bagikan Link & Undang Talent'
        }
        subtitle="Salin tautan undangan untuk dibagikan langsung atau pilih beberapa kreator sekaligus."
        maxWidth="max-w-xl"
      >
        <div className="space-y-5">
          {/* Campaign Share Link */}
          {inviteUrl && (
            <div className="p-4 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] space-y-2">
              <div className="text-xs font-extrabold text-[#30272D] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[#7A2E4D]" />
                {savedCampaign?.visibility === 'PRIVATE'
                  ? 'Tautan Khusus Private (Private-Only Link)'
                  : 'Tautan Undangan Langsung Campaign'}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={inviteUrl}
                  className="ch-input py-2 text-xs font-mono bg-white flex-1"
                />
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className={`ch-btn ch-btn-sm shrink-0 ${
                    copiedLink ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]' : 'ch-btn-primary'
                  }`}
                >
                  {copiedLink ? (
                    <span className="inline-flex items-center gap-1 animate-pop-in">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Tersalin
                    </span>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Salin Tautan
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Multi-select Creator Directory */}
          <div className="space-y-3">
            <div className="text-xs font-extrabold uppercase text-[#695862]">Undang Talent Langsung (Multi-Select)</div>
            <div className="relative">
              <Search className="w-4 h-4 text-[#858585] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={creatorSearch}
                onChange={(e) => {
                  setCreatorSearch(e.target.value);
                  loadCreatorsForInvite(e.target.value);
                }}
                placeholder="Cari nama kreator, niche, atau kota..."
                className="ch-input pl-10 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {creators.map((c) => {
                const disabled = alreadyInvitedIds.has(c.id);
                const checked = selectedCreatorIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleCreatorSelection(c.id)}
                    className={`w-full text-left p-3 rounded-2xl border flex items-center justify-between gap-3 transition-all duration-150 ${
                      disabled
                        ? 'opacity-55 cursor-not-allowed border-[#EFDBE0] bg-[#FAF0F2]'
                        : checked
                        ? 'border-[#30272D] bg-[#F7D6D0]/45'
                        : 'border-[#EFDBE0] bg-white hover:border-[#3D2430]/35'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={c.avatarUrl} initials={c.avatarInitials} name={c.name} size="sm" seed={c.id} />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#30272D] truncate">
                          {c.name}{' '}
                          <span className="text-[11px] font-semibold text-[#695862]">
                            ({c.agency ? c.agency.name : 'Independent'})
                          </span>
                        </div>
                        <div className="text-[11px] text-[#695862]">
                          {formatCompactNumber(c.stats.totalFollowers)} followers · ER {c.stats.avgEr}% · Rate mulai{' '}
                          {c.stats.minRate ? formatRupiah(c.stats.minRate) : 'Negosiasi'}
                        </div>
                      </div>
                    </div>
                    {disabled ? (
                      <span className="ch-badge ch-badge-done text-[10px] shrink-0">Terundang</span>
                    ) : (
                      <div
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          checked ? 'bg-[#30272D] border-[#30272D] text-white' : 'border-[#E2B4BD]'
                        }`}
                      >
                        {checked && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFDBE0] flex-wrap">
            <button
              type="button"
              onClick={() => {
                setPrivateModalOpen(false);
                if (!isEdit) navigate('/brand/monitor');
              }}
              className="ch-btn ch-btn-secondary ch-btn-sm"
            >
              {isEdit ? 'Tutup' : 'Selesai & Buka Monitor'}
            </button>
            <button
              type="button"
              disabled={selectedCreatorIds.length === 0 || sendingBatch}
              onClick={handleSendBatchInvites}
              className="ch-btn ch-btn-primary ch-btn-sm"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingBatch
                ? 'Mengirim Undangan...'
                : `Kirim Undangan ke (${selectedCreatorIds.length}) Talent`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
