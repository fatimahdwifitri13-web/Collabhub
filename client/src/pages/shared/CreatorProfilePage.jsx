import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Send, ExternalLink, Building2, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCampaignPrice, formatCompactNumber, formatRupiah } from '../../lib/format';
import Avatar from '../../components/Avatar';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';

export default function CreatorProfilePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [creator, setCreator] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ratecard');

  // Brand Invite Modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [brandCampaigns, setBrandCampaigns] = useState([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [selectedRateCardId, setSelectedRateCardId] = useState('');
  const [agreedReward, setAgreedReward] = useState('');
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    apiFetch(`/users/${id}`)
      .then((res) => setCreator(res.user))
      .catch(() => setCreator(null))
      .finally(() => setLoading(false));
  }, [id]);

  const openInviteModal = async ({ presetRateCardId = '', presetPrice = '' } = {}) => {
    setSelectedRateCardId(presetRateCardId);
    if (presetPrice) setAgreedReward(String(presetPrice));
    setInviteOpen(true);
    try {
      const res = await apiFetch('/campaigns');
      const openCamps = (res.campaigns || []).filter((c) => c.status === 'OPEN');
      setBrandCampaigns(openCamps);
      if (openCamps.length > 0) {
        setSelectedCampaignId(String(openCamps[0].id));
        if (!presetPrice) {
          setAgreedReward(String(openCamps[0].rewardAmount));
        }
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRateCardSelect = (rcId) => {
    setSelectedRateCardId(rcId);
    if (rcId) {
      const rc = creator.rateCardItems.find((r) => String(r.id) === rcId);
      if (rc) setAgreedReward(String(rc.price));
    } else {
      const camp = brandCampaigns.find((c) => String(c.id) === selectedCampaignId);
      if (camp) setAgreedReward(String(camp.rewardAmount));
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!selectedCampaignId) {
      showToast('Pilih campaign terlebih dahulu.', 'error');
      return;
    }
    setInviting(true);
    try {
      const res = await apiFetch('/collaborations/invite', {
        method: 'POST',
        body: {
          campaignId: Number(selectedCampaignId),
          influencerId: creator.id,
          rateCardId: selectedRateCardId ? Number(selectedRateCardId) : undefined,
          agreedReward: agreedReward ? Number(agreedReward) : undefined,
        },
      });
      showToast(res.message);
      setInviteOpen(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setInviting(false);
    }
  };

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat profil kreator...</div>;
  if (!creator) return <EmptyState title="Profil kreator tidak ditemukan" />;

  const socials = creator.socialAccounts || [];
  const avgEr = creator.creatorStats?.avgEr || 0;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
          <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
          Kembali
        </button>
        {user.role === 'BRAND' && (
          <button type="button" onClick={() => openInviteModal()} className="ch-btn ch-btn-primary ch-btn-sm">
            <Send className="w-3.5 h-3.5" />
            Undang Kreator
          </button>
        )}
      </div>

      {/* Header Card */}
      <div className="ch-card p-6 space-y-4">
        <div className="flex items-start gap-4">
          <Avatar src={creator.avatarUrl} initials={creator.avatarInitials} name={creator.name} size="xl" seed={creator.id} />
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-extrabold text-[#30272D]">{creator.name}</h1>
            <p className="text-sm text-[#695862]">
              {creator.category} {creator.city ? `· ${creator.city}` : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              <span className={`ch-badge ${creator.isAvailable ? 'ch-badge-done' : 'ch-badge-neutral'}`}>
                {creator.isAvailable ? 'Tersedia untuk Campaign' : 'Sedang Sibuk'}
              </span>
              {creator.agency ? (
                <Link
                  to={`/agencies/${creator.agency.id}`}
                  className="ch-badge ch-badge-active hover:opacity-85"
                >
                  <Building2 className="w-3 h-3" />
                  Dikelola {creator.agency.name}
                </Link>
              ) : (
                <span className="ch-badge ch-badge-neutral">Kreator Independent</span>
              )}
            </div>
          </div>
        </div>
        {creator.bio && <p className="text-sm text-[#4A4A4A] leading-relaxed">{creator.bio}</p>}
      </div>

      {/* Social Metrics Strip */}
      <div className="ch-card p-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-center">
          {socials.length > 0 ? (
            socials.map((s) => (
              <div key={s.id} className="p-3 rounded-2xl bg-[#FAF0F2]">
                <div className="text-xl font-extrabold text-[#30272D]">{formatCompactNumber(s.followers)}</div>
                <div className="text-xs font-bold text-[#695862] mt-0.5">{s.platform}</div>
                <div className="text-[11px] text-[#858585]">{s.handle} · ER {s.engagementRate}%</div>
              </div>
            ))
          ) : (
            <div className="col-span-full text-sm text-[#695862]">Belum ada akun media sosial terhubung.</div>
          )}
        </div>

        <div className="mt-4 ch-panel-peach px-5 py-3.5 flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="text-sm font-extrabold text-[#30272D]">Rata-rata Engagement Rate: {avgEr}%</div>
            <div className="text-xs text-[#4A4A4A]">
              Total {formatCompactNumber(creator.creatorStats?.totalFollowers || 0)} pengikut ·{' '}
              {creator.creatorStats?.completedCount || 0} campaign selesai di CollabHub
            </div>
          </div>
          <CheckCircle2 className="w-5 h-5 text-[#7A2E4D]" />
        </div>
      </div>

      {/* Tabs: Rate Card & Portofolio */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('ratecard')}
          className={`py-3 rounded-2xl font-bold text-sm border-[1.5px] transition ${
            activeTab === 'ratecard'
              ? 'bg-[#30272D] text-white border-[#30272D]'
              : 'bg-white text-[#695862] border-[#EFDBE0]'
          }`}
        >
          Rate Card ({creator.rateCardItems?.length || 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('portfolio')}
          className={`py-3 rounded-2xl font-bold text-sm border-[1.5px] transition ${
            activeTab === 'portfolio'
              ? 'bg-[#30272D] text-white border-[#30272D]'
              : 'bg-white text-[#695862] border-[#EFDBE0]'
          }`}
        >
          Portofolio ({creator.portfolioItems?.length || 0})
        </button>
      </div>

      {activeTab === 'ratecard' ? (
        <div className="ch-card divide-y divide-[#EFDBE0]">
          {creator.rateCardItems?.length > 0 ? (
            creator.rateCardItems.map((rc) => (
              <div key={rc.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="ch-badge ch-badge-neutral">{rc.platform}</span>
                    <span className="text-xs text-[#695862]">
                      Est. {rc.turnaroundDays} hari · Maks. {rc.maxRevisions}x revisi
                    </span>
                  </div>
                  <h3 className="font-bold text-[#30272D] mt-1.5">{rc.deliverable}</h3>
                  {rc.notes && <p className="text-xs text-[#695862] mt-1">{rc.notes}</p>}
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-extrabold text-[#30272D]">{formatRupiah(rc.price)}</div>
                  {user.role === 'BRAND' && (
                    <button
                      type="button"
                      onClick={() =>
                        openInviteModal({
                          presetRateCardId: String(rc.id),
                          presetPrice: String(rc.price),
                        })
                      }
                      className="text-xs font-bold text-[#7A2E4D] hover:underline mt-1"
                    >
                      Undang dengan paket ini →
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="p-6 text-center text-sm text-[#695862]">Kreator belum menambahkan Rate Card.</div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {creator.portfolioItems?.length > 0 ? (
            creator.portfolioItems.map((p) => (
              <div key={p.id} className="ch-card p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="ch-badge ch-badge-neutral">{p.platform}</span>
                  <span className="text-xs font-bold text-[#695862]">{p.brandName}</span>
                </div>
                <h3 className="font-bold text-[#30272D]">{p.title}</h3>
                {p.metricsSummary && (
                  <p className="text-xs font-semibold text-[#7A2E4D] bg-[#FAF0F2] px-3 py-1.5 rounded-xl">
                    {p.metricsSummary}
                  </p>
                )}
                {p.postUrl && (
                  <a
                    href={p.postUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#30272D] hover:underline pt-1"
                  >
                    Lihat Publikasi <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))
          ) : (
            <div className="col-span-full ch-card p-6 text-center text-sm text-[#695862]">
              Belum ada item portofolio.
            </div>
          )}
        </div>
      )}

      {/* Brand · Undang Kreator Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title={`Undang ${creator.name}`}
        subtitle="Pilih campaign (Public atau Private) dan paket Rate Card opsional."
      >
        {brandCampaigns.length === 0 ? (
          <div className="space-y-4 text-center py-4">
            <p className="text-sm text-[#695862]">
              Anda belum memiliki campaign berstatus Terbuka (OPEN). Buat campaign terlebih dahulu.
            </p>
            <Link to="/brand/campaigns/new" className="ch-btn ch-btn-primary">
              Buat Campaign Baru
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSendInvite} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                Pilih Campaign
              </label>
              <select
                value={selectedCampaignId}
                onChange={(e) => {
                  setSelectedCampaignId(e.target.value);
                  const found = brandCampaigns.find((c) => String(c.id) === e.target.value);
                  if (found && !selectedRateCardId) setAgreedReward(String(found.rewardAmount));
                }}
                className="ch-select"
                required
              >
                {brandCampaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.visibility}] {c.title} — {formatCampaignPrice(c)}
                  </option>
                ))}
              </select>
            </div>

            {creator.rateCardItems?.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                  Pilih Paket Rate Card (Opsional)
                </label>
                <select
                  value={selectedRateCardId}
                  onChange={(e) => handleRateCardSelect(e.target.value)}
                  className="ch-select"
                >
                  <option value="">Gunakan budget standar campaign</option>
                  {creator.rateCardItems.map((rc) => (
                    <option key={rc.id} value={rc.id}>
                      {rc.platform} · {rc.deliverable} ({formatRupiah(rc.price)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                Nilai Reward Disepakati (IDR)
              </label>
              <input
                type="number"
                min={100000}
                step={50000}
                required
                value={agreedReward}
                onChange={(e) => setAgreedReward(e.target.value)}
                className="ch-input"
              />
            </div>

            {creator.agency && (
              <div className="p-3.5 rounded-2xl bg-[#FAF0F2] text-xs text-[#4A4A4A]">
                Kreator ini berada di bawah naungan <strong>{creator.agency.name}</strong>. Undangan juga akan
                diteruskan otomatis ke pihak Agency.
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setInviteOpen(false)} className="ch-btn ch-btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={inviting} className="ch-btn ch-btn-primary">
                <Send className="w-4 h-4" />
                {inviting ? 'Mengirim...' : 'Kirim Undangan'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
