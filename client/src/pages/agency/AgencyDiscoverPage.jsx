import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  UserPlus,
  Users,
  ArrowRight,
  Send,
  Sparkles,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import {
  PLATFORMS,
  formatCampaignKpiSummary,
  formatCampaignPriceShort,
  formatCompactNumber,
  formatDateID,
  formatRupiah,
  getCampaignPlatforms,
  getCampaignPricingTag,
  normalizeSearchText,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';
import { AgencyTalentModal } from '../../components/AgencyTalentModal';
import SelectTalentModal from '../../components/SelectTalentModal';

const CATEGORY_CHIPS = ['Semua', 'Beauty', 'Food', 'Tech', 'Fashion', 'Fitness', 'Lifestyle'];

export default function AgencyDiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const rawTab = searchParams.get('tab') || 'campaign';
  const tab = rawTab === 'talent' || rawTab === 'cari-talent' ? 'talent' : 'campaign';
  const setTab = (t) => setSearchParams({ tab: t });

  const [campaigns, setCampaigns] = useState([]);
  const [independentCreators, setIndependentCreators] = useState([]);
  const [sentInvites, setSentInvites] = useState([]);
  const [loading, setLoading] = useState(true);

  // Compact search + filter state
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('Semua');
  const [showFilters, setShowFilters] = useState(false);
  const [platform, setPlatform] = useState('Semua');
  const [minFollowers, setMinFollowers] = useState('');
  const [minEr, setMinEr] = useState('');
  const [minBudget, setMinBudget] = useState('');

  // Modals (Zero page bounce!)
  const [talentModalOpen, setTalentModalOpen] = useState(false);
  const [preselectedCreator, setPreselectedCreator] = useState(null);
  const [selectTalentCampaign, setSelectTalentCampaign] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const normalizedQ = normalizeSearchText(q);

      const campParams = new URLSearchParams();
      if (normalizedQ) campParams.set('q', normalizedQ);
      if (category !== 'Semua') campParams.set('category', category);
      if (platform !== 'Semua') campParams.set('platform', platform);
      if (minBudget) campParams.set('minBudget', minBudget);

      const creatorParams = new URLSearchParams();
      creatorParams.set('onlyIndependentForAgency', 'true');
      if (normalizedQ) creatorParams.set('q', normalizedQ);
      if (category !== 'Semua') creatorParams.set('category', category);
      if (platform !== 'Semua') creatorParams.set('platform', platform);
      if (minFollowers) creatorParams.set('minFollowers', minFollowers);
      if (minEr) creatorParams.set('minEr', minEr);

      const [campRes, creatorsRes, invRes] = await Promise.all([
        apiFetch(`/campaigns?${campParams.toString()}`),
        apiFetch(`/users/creators?${creatorParams.toString()}`),
        apiFetch('/agency/invites'),
      ]);

      setCampaigns(campRes.campaigns || []);
      // Strict guard: ONLY Independent influencers (!creator.agencyId)
      setIndependentCreators((creatorsRes.creators || []).filter((c) => !c.agencyId));
      setSentInvites(invRes.invites || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadAll, 180);
    return () => clearTimeout(t);
  }, [q, category, platform, minFollowers, minEr, minBudget]);

  const pendingInviteIds = new Set(
    sentInvites.filter((inv) => inv.status === 'PENDING').map((inv) => inv.influencerId)
  );

  const openInviteModal = (creator = null) => {
    setPreselectedCreator(creator);
    setTalentModalOpen(true);
  };

  const activeAdvancedFilterCount =
    (platform !== 'Semua' ? 1 : 0) +
    (tab === 'talent' ? (minFollowers ? 1 : 0) + (minEr ? 1 : 0) : minBudget ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Fixed Header & Single Action */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold text-[#30272D]">Discover</h1>
          <p className="text-sm text-[#695862]">
            Eksplor campaign brand terbuka atau undang kreator independent.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openInviteModal(null)}
          className="ch-btn ch-btn-primary ch-btn-sm shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          + Undang Talent
        </button>
      </div>

      {/* Compact Above-the-Fold Controls (Max 2 Rows Before Cards) */}
      <div className="space-y-2.5">
        {/* Row 1: 2-Tab Switch + Search + Filter Toggle */}
        <div className="flex flex-col md:flex-row md:items-center gap-2.5">
          <div className="p-1 rounded-2xl bg-[#EFDBE0]/75 border border-[#E2B4BD]/55 grid grid-cols-2 gap-1 md:w-72 shrink-0">
            <button
              type="button"
              onClick={() => setTab('campaign')}
              className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 active:scale-[0.98] ${
                tab === 'campaign'
                  ? 'bg-[#30272D] text-white'
                  : 'text-[#5D4C56] hover:bg-white/60 hover:text-[#30272D]'
              }`}
            >
              Campaign ({campaigns.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('talent')}
              className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 active:scale-[0.98] ${
                tab === 'talent'
                  ? 'bg-[#30272D] text-white'
                  : 'text-[#5D4C56] hover:bg-white/60 hover:text-[#30272D]'
              }`}
            >
              Cari Talent ({independentCreators.length})
            </button>
          </div>

          <div className="flex items-center gap-2 flex-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#858585] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari campaign, nama kreator, atau @username..."
                className="ch-input !py-2.5 pl-10 bg-white text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className={`ch-btn ch-btn-secondary !py-2.5 px-3.5 text-xs shrink-0 ${
                activeAdvancedFilterCount > 0 ? '!border-[#30272D] !bg-[#FAF0F2]' : ''
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter{activeAdvancedFilterCount > 0 ? ` (${activeAdvancedFilterCount})` : ''}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#695862] transition-transform duration-200 ${
                  showFilters ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {/* Row 2: Horizontal Category Pill Rail */}
        <div className="p-1 rounded-2xl bg-[#EFDBE0]/75 border border-[#E2B4BD]/55 flex gap-1 overflow-x-auto no-scrollbar">
          {CATEGORY_CHIPS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-150 ${
                category === cat
                  ? 'bg-[#30272D] text-white'
                  : 'text-[#5D4C56] hover:bg-white/60 hover:text-[#30272D]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Smooth Collapsible Advanced Filters Accordion */}
        <div className="ch-accordion" data-open={showFilters ? 'true' : 'false'}>
          <div className="ch-accordion-inner">
            <div className="ch-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Platform</label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="ch-select !py-2 text-sm"
                >
                  <option value="Semua">Semua Platform</option>
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              {tab === 'talent' ? (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                      Min. Followers
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={minFollowers}
                      onChange={(e) => setMinFollowers(e.target.value)}
                      placeholder="Contoh: 50000"
                      className="ch-input !py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                      Min. ER (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={minEr}
                      onChange={(e) => setMinEr(e.target.value)}
                      placeholder="Contoh: 5"
                      className="ch-input !py-2 text-sm"
                    />
                  </div>
                </>
              ) : (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                    Min. Reward Campaign (IDR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={250000}
                    value={minBudget}
                    onChange={(e) => setMinBudget(e.target.value)}
                    placeholder="Contoh: 1500000"
                    className="ch-input !py-2 text-sm"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat data...</div>
      ) : tab === 'campaign' ? (
        campaigns.length === 0 ? (
          <div key="campaign-empty" className="animate-fade-up">
            <EmptyState
              icon={Sparkles}
              title="Tidak ada campaign ditemukan"
              description="Coba ubah kata kunci pencarian atau kategori untuk melihat campaign terbuka."
            />
          </div>
        ) : (
          <div key="campaign-grid" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {campaigns.map((c, idx) => (
              <div
                key={c.id}
                style={{ '--stagger-i': Math.min(idx, 5) }}
                className="ch-card ch-card-interactive ch-stagger p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <Link to={`/brands/${c.brand.id}`} className="flex items-center gap-3 min-w-0">
                      <Avatar src={c.brand.avatarUrl} initials={c.brand.avatarInitials} name={c.brand.name} size="md" seed={c.brand.id} />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#30272D] truncate">{c.brand.name}</div>
                        <div className="text-xs text-[#695862]">
                          {c.category} · {c.platform}
                        </div>
                      </div>
                    </Link>
                    <div className="px-3 py-1.5 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] text-right shrink-0">
                      <div className="text-[10px] font-bold text-[#695862]">{getCampaignPricingTag(c)}</div>
                      <div className="text-sm font-extrabold text-[#7A2E4D] tabular-nums">
                        {formatCampaignPriceShort(c)}
                      </div>
                    </div>
                  </div>
                  <h2 className="font-extrabold text-[#30272D]">{c.title}</h2>
                  <p className="text-xs text-[#695862] line-clamp-2">{c.brief}</p>
                  <div className="flex items-center flex-wrap gap-1.5">
                    {getCampaignPlatforms(c).map((plat) => (
                      <span key={plat} className="ch-badge ch-badge-active text-[10px]">
                        {plat}
                      </span>
                    ))}
                  </div>
                  <div className="text-xs text-[#695862] tabular-nums">
                    {formatCampaignKpiSummary(c)} · Tenggat {formatDateID(c.deadline)}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EFDBE0] flex items-center justify-between gap-3">
                  <Link
                    to={`/campaigns/${c.id}`}
                    className="group text-xs font-bold text-[#695862] hover:text-[#30272D] inline-flex items-center gap-1"
                  >
                    Lihat Brief{' '}
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSelectTalentCampaign(c)}
                    className="ch-btn ch-btn-primary ch-btn-sm"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Pilih Talent
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* TAB: CARI TALENT (STRICTLY INDEPENDENT CREATORS — AIRY CARD DESIGN) */
        <div key="cari-talent" className="animate-fade-up">
          {independentCreators.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Belum ada kreator Independent yang cocok"
              description="Coba ubah kata kunci, longgarkan filter, atau cari kreator terdaftar melalui tombol Undang Talent."
              action={
                <button
                  type="button"
                  onClick={() => openInviteModal(null)}
                  className="ch-btn ch-btn-primary ch-btn-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  + Undang Talent
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {independentCreators.map((cr, idx) => {
                const isInvited = pendingInviteIds.has(cr.id);
                const portfolioCount = cr.portfolioItems?.length || 0;
                const minRate = cr.stats?.minRate || 0;

                return (
                  <div
                    key={cr.id}
                    style={{ '--stagger-i': Math.min(idx, 5) }}
                    className="ch-card ch-stagger p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      {/* Identity Row (Max 1 badge: Independent; availability shown as subtle avatar dot) */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="relative shrink-0">
                            <Avatar src={cr.avatarUrl} initials={cr.avatarInitials} name={cr.name} size="lg" seed={cr.id} />
                            <span
                              title={cr.isAvailable ? 'Tersedia' : 'Sibuk'}
                              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full ring-2 ring-white ${
                                cr.isAvailable ? 'bg-emerald-500' : 'bg-amber-400'
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-extrabold text-[#30272D] truncate">{cr.name}</h3>
                            <div className="text-xs font-bold text-[#7A2E4D]">@{cr.username}</div>
                            <p className="text-xs text-[#695862] mt-0.5 truncate">
                              {cr.category || 'Kreator'} · {cr.city || 'Indonesia'}
                            </p>
                          </div>
                        </div>
                        <span className="ch-badge ch-badge-done text-[11px] shrink-0">Independent</span>
                      </div>

                      {/* Clean Single-Line Typographic Metrics (Zero Boxitis) */}
                      <div className="pt-1 space-y-1">
                        <p className="text-xs sm:text-sm font-bold text-[#30272D] tabular-nums">
                          {formatCompactNumber(cr.stats?.totalFollowers || 0)} Followers{' '}
                          <span className="text-[#C87D87] mx-1">·</span>
                          {cr.stats?.avgEr || 0}% ER{' '}
                          <span className="text-[#C87D87] mx-1">·</span>
                          {portfolioCount} Portofolio
                        </p>
                        <p className="text-xs text-[#695862] tabular-nums">
                          Rate mulai:{' '}
                          <strong className="text-[#30272D]">
                            {minRate > 0 ? formatRupiah(minRate) : 'Negosiasi'}
                          </strong>
                        </p>
                      </div>
                    </div>

                    {/* Roomy 2-Button Footer */}
                    <div className="pt-3 border-t border-[#EFDBE0] flex items-center gap-3">
                      <Link
                        to={`/creators/${cr.id}`}
                        className="ch-btn ch-btn-secondary flex-1 !py-2.5 text-xs"
                      >
                        Lihat Profil
                      </Link>
                      {isInvited ? (
                        <span className="ch-badge ch-badge-pending flex-1 justify-center !py-2.5 text-xs">
                          Undangan Terkirim
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openInviteModal(cr)}
                          className="ch-btn ch-btn-primary flex-1 !py-2.5 text-xs"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Undang ke Agency
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Quick Invite Talent Modal */}
      <AgencyTalentModal
        open={talentModalOpen}
        onClose={() => {
          setTalentModalOpen(false);
          setPreselectedCreator(null);
        }}
        preselectedCreator={preselectedCreator}
        sentInvites={sentInvites}
        onSuccess={loadAll}
      />

      {/* Quick In-Place Select Talent Modal (No page navigation!) */}
      <SelectTalentModal
        open={Boolean(selectTalentCampaign)}
        onClose={() => setSelectTalentCampaign(null)}
        campaign={selectTalentCampaign}
      />
    </div>
  );
}
