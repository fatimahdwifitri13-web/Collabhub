import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal, Send, Building2, User, ChevronDown } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import {
  PLATFORMS,
  formatCampaignPrice,
  formatCompactNumber,
  formatRupiah,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';

export default function BrandDiscoverTalentPage() {
  const { showToast } = useToast();

  const [creators, setCreators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('Semua');
  const [platform, setPlatform] = useState('Semua');
  const [managementType, setManagementType] = useState('ALL');
  const [minFollowers, setMinFollowers] = useState('');
  const [minEr, setMinEr] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Quick Invite Modal
  const [inviteCreator, setInviteCreator] = useState(null);
  const [brandCampaigns, setBrandCampaigns] = useState([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [selectedRateCardId, setSelectedRateCardId] = useState('');
  const [agreedReward, setAgreedReward] = useState('');
  const [inviting, setInviting] = useState(false);

  const loadCreators = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (category !== 'Semua') params.set('category', category);
      if (platform !== 'Semua') params.set('platform', platform);
      if (managementType !== 'ALL') params.set('managementType', managementType);
      if (minFollowers) params.set('minFollowers', minFollowers);
      if (minEr) params.set('minEr', minEr);
      if (maxPrice) params.set('maxPrice', maxPrice);

      const res = await apiFetch(`/users/creators?${params.toString()}`);
      setCreators(res.creators || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(loadCreators, 200);
    return () => clearTimeout(timer);
  }, [q, category, platform, managementType, minFollowers, minEr, maxPrice]);

  const openInvite = async (creator) => {
    setInviteCreator(creator);
    setSelectedRateCardId('');
    try {
      const res = await apiFetch('/campaigns');
      const openCamps = (res.campaigns || []).filter((c) => c.status === 'OPEN');
      setBrandCampaigns(openCamps);
      if (openCamps.length > 0) {
        setSelectedCampaignId(String(openCamps[0].id));
        setAgreedReward(String(openCamps[0].rewardAmount));
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    setInviting(true);
    try {
      const res = await apiFetch('/collaborations/invite', {
        method: 'POST',
        body: {
          campaignId: Number(selectedCampaignId),
          influencerId: inviteCreator.id,
          rateCardId: selectedRateCardId ? Number(selectedRateCardId) : undefined,
          agreedReward: agreedReward ? Number(agreedReward) : undefined,
        },
      });
      showToast(res.message);
      setInviteCreator(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#30272D]">Temukan Talent</h1>
          <p className="text-sm text-[#695862]">
            Temukan kreator Independent maupun Management yang paling cocok dengan target campaign Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          className="ch-btn ch-btn-secondary ch-btn-sm w-fit"
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filter Lanjutan
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#695862] transition-transform duration-200 ${showFilters ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#858585] absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama kreator, niche, kota, atau nama agency..."
          className="ch-input pl-11 bg-white"
        />
      </div>

      {/* Category Chips */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {['Semua', 'Beauty', 'Food', 'Tech', 'Fashion', 'Fitness'].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`ch-chip ${category === cat ? 'ch-chip-active' : ''}`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Smooth Grid-Rows Advanced Filters Accordion */}
      <div className="ch-accordion" data-open={showFilters ? 'true' : 'false'}>
        <div className="ch-accordion-inner">
          <div className="ch-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Status Kreator</label>
              <select
                value={managementType}
                onChange={(e) => setManagementType(e.target.value)}
                className="ch-select py-2.5 text-sm"
              >
                <option value="ALL">Semua Status</option>
                <option value="INDEPENDENT">Independent</option>
                <option value="MANAGEMENT">Di Bawah Management</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="ch-select py-2.5 text-sm"
              >
                <option value="Semua">Semua Platform</option>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Min. Followers</label>
              <input
                type="number"
                value={minFollowers}
                onChange={(e) => setMinFollowers(e.target.value)}
                placeholder="Contoh: 50000"
                className="ch-input py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Min. ER (%)</label>
              <input
                type="number"
                step="0.5"
                value={minEr}
                onChange={(e) => setMinEr(e.target.value)}
                placeholder="Contoh: 5"
                className="ch-input py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Maks. Rate Card (IDR)</label>
              <input
                type="number"
                step={250000}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Contoh: 3000000"
                className="ch-input py-2.5 text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Creators Grid */}
      {loading ? (
        <div className="ch-card p-8 text-center text-sm text-[#695862]">Mencari kreator...</div>
      ) : creators.length === 0 ? (
        <EmptyState
          icon={User}
          title="Kreator tidak ditemukan"
          description="Coba ubah kata kunci atau longgarkan filter pencarian Anda."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {creators.map((c, idx) => {
            const topSocial = c.socialAccounts?.[0];
            return (
              <div
                key={c.id}
                style={{ '--stagger-i': Math.min(idx, 5) }}
                className="ch-card ch-card-interactive ch-stagger p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Avatar src={c.avatarUrl} initials={c.avatarInitials} name={c.name} size="lg" seed={c.id} />
                      <div className="min-w-0">
                        <h3 className="font-extrabold text-base text-[#30272D] truncate">{c.name}</h3>
                        <p className="text-xs text-[#695862] truncate">
                          {c.category} {c.city ? `· ${c.city}` : ''}
                        </p>
                      </div>
                    </div>
                    {c.agency ? (
                      <Link
                        to={`/agencies/${c.agency.id}`}
                        className="ch-badge ch-badge-active shrink-0 hover:opacity-85"
                      >
                        <Building2 className="w-3 h-3" />
                        {c.agency.name.split(' ')[0]}
                      </Link>
                    ) : (
                      <span className="ch-badge ch-badge-neutral shrink-0">Independent</span>
                    )}
                  </div>

                  {/* Two pastel metric boxes matching Figma mockup */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3.5 rounded-2xl bg-[#F7D6D0]/55 border border-[#F0C2BA]">
                      <div className="text-lg font-extrabold text-[#30272D]">
                        {formatCompactNumber(c.stats.totalFollowers)}
                      </div>
                      <div className="text-[11px] font-semibold text-[#695862]">
                        {topSocial ? `Pengikut (${topSocial.platform}+)` : 'Total Pengikut'}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0]">
                      <div className="text-lg font-extrabold text-[#30272D]">{c.stats.avgEr}%</div>
                      <div className="text-[11px] font-semibold text-[#695862]">Engagement rate</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#695862]">
                    <span>
                      Rate mulai:{' '}
                      <strong className="text-[#30272D]">
                        {c.stats.minRate ? formatRupiah(c.stats.minRate) : 'Negosiasi'}
                      </strong>
                    </span>
                    <span>{c.portfolioItems?.length || 0} Portofolio</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link to={`/creators/${c.id}`} className="ch-btn ch-btn-secondary ch-btn-sm">
                    Lihat Profil
                  </Link>
                  <button
                    type="button"
                    onClick={() => openInvite(c)}
                    className="ch-btn ch-btn-primary ch-btn-sm"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Undang
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Invite Modal */}
      <Modal
        open={Boolean(inviteCreator)}
        onClose={() => setInviteCreator(null)}
        title={inviteCreator ? `Undang ${inviteCreator.name}` : 'Undang Kreator'}
        subtitle="Pilih campaign Brand Anda dan kirim undangan kerja sama."
      >
        {brandCampaigns.length === 0 ? (
          <div className="text-center py-4 space-y-3">
            <p className="text-sm text-[#695862]">Belum ada campaign berstatus OPEN.</p>
            <Link to="/brand/campaigns/new" className="ch-btn ch-btn-primary">
              Buat Campaign Baru
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSendInvite} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Campaign Tujuan</label>
              <select
                value={selectedCampaignId}
                onChange={(e) => {
                  setSelectedCampaignId(e.target.value);
                  const c = brandCampaigns.find((x) => String(x.id) === e.target.value);
                  if (c && !selectedRateCardId) setAgreedReward(String(c.rewardAmount));
                }}
                className="ch-select"
                required
              >
                {brandCampaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.visibility}] {c.title} ({formatCampaignPrice(c)})
                  </option>
                ))}
              </select>
            </div>

            {inviteCreator?.rateCardItems?.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                  Paket Rate Card Kreator (Opsional)
                </label>
                <select
                  value={selectedRateCardId}
                  onChange={(e) => {
                    setSelectedRateCardId(e.target.value);
                    const rc = inviteCreator.rateCardItems.find((r) => String(r.id) === e.target.value);
                    if (rc) setAgreedReward(String(rc.price));
                  }}
                  className="ch-select"
                >
                  <option value="">Sesuai budget campaign</option>
                  {inviteCreator.rateCardItems.map((rc) => (
                    <option key={rc.id} value={rc.id}>
                      {rc.platform} · {rc.deliverable} — {formatRupiah(rc.price)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Reward Disepakati (IDR)</label>
              <input
                type="number"
                required
                min={100000}
                step={50000}
                value={agreedReward}
                onChange={(e) => setAgreedReward(e.target.value)}
                className="ch-input"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setInviteCreator(null)} className="ch-btn ch-btn-secondary">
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
