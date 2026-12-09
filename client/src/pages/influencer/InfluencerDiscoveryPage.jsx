import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowRight, SlidersHorizontal, Sparkles, ChevronDown } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import {
  PLATFORMS,
  formatCampaignKpiSummary,
  formatCampaignPriceShort,
  formatCompactNumber,
  formatDateID,
  getCampaignPlatforms,
  getCampaignPricingTag,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';

export default function InfluencerDiscoveryPage() {
  const { showToast } = useToast();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('Semua');
  const [platform, setPlatform] = useState('Semua');
  const [minBudget, setMinBudget] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (category !== 'Semua') params.set('category', category);
      if (platform !== 'Semua') params.set('platform', platform);
      if (minBudget) params.set('minBudget', minBudget);
      const res = await apiFetch(`/campaigns?${params.toString()}`);
      setCampaigns(res.campaigns || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [q, category, platform, minBudget]);

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-[#30272D]">Campaign untuk Kreator</h1>
          <p className="text-sm text-[#695862]">Temukan peluang kolaborasi publik terbaru dari brand tepercaya.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          className="ch-btn ch-btn-secondary ch-btn-sm"
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filter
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
          placeholder="Cari campaign atau nama brand..."
          className="ch-input pl-11 bg-white"
        />
      </div>

      {/* Category Chips matching Figma */}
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

      <div className="ch-accordion" data-open={showFilters ? 'true' : 'false'}>
        <div className="ch-accordion-inner">
          <div className="ch-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Platform</label>
              <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="ch-select py-2.5 text-sm">
                <option value="Semua">Semua Platform</option>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">Min. Reward (IDR)</label>
              <input
                type="number"
                step={250000}
                value={minBudget}
                onChange={(e) => setMinBudget(e.target.value)}
                placeholder="Contoh: 1500000"
                className="ch-input py-2.5 text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat daftar campaign...</div>
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Belum ada campaign yang cocok"
          description="Coba kata kunci atau kategori lain untuk menemukan peluang campaign publik."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((c, idx) => (
            <div
              key={c.id}
              style={{ '--stagger-i': Math.min(idx, 5) }}
              className="ch-card ch-card-interactive ch-stagger p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <Link to={`/brands/${c.brand.id}`} className="flex items-center gap-3 min-w-0 group">
                    <Avatar src={c.brand.avatarUrl} initials={c.brand.avatarInitials} name={c.brand.name} size="md" seed={c.brand.id} />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#30272D] group-hover:underline truncate">
                        {c.brand.name}
                      </div>
                      <div className="text-xs text-[#695862]">Campaign publik · {c.category}</div>
                    </div>
                  </Link>
                  <div className="px-3.5 py-1.5 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] text-right shrink-0">
                    <div className="text-[10px] font-bold text-[#695862]">{getCampaignPricingTag(c)}</div>
                    <div className="text-sm font-extrabold text-[#7A2E4D] tabular-nums">
                      {formatCampaignPriceShort(c)}
                    </div>
                  </div>
                </div>

                <div>
                  <h2 className="font-extrabold text-base text-[#30272D]">{c.title}</h2>
                  <p className="text-xs text-[#695862] mt-1 line-clamp-2">{c.brief}</p>
                </div>

                <div className="flex items-center flex-wrap gap-1.5 text-xs">
                  {getCampaignPlatforms(c).map((plat) => (
                    <span key={plat} className="ch-badge ch-badge-active">
                      {plat}
                    </span>
                  ))}
                  <span className="text-[#695862] font-semibold tabular-nums">
                    {formatCampaignKpiSummary(c)}
                  </span>
                  <span className="text-[#E2B4BD]">•</span>
                  <span className="text-[#695862]">Tenggat {formatDateID(c.deadline)}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EFDBE0] flex items-center justify-between gap-2">
                {c.myCollaboration ? (
                  <StatusBadge status={c.myCollaboration.status} contentStatus={c.myCollaboration.contentStatus} />
                ) : (
                  <span className="text-xs font-semibold text-[#695862]">
                    Min. {formatCompactNumber(c.minFollowers)} pengikut
                  </span>
                )}
                <Link
                  to={`/campaigns/${c.id}`}
                  className="group text-xs font-extrabold text-[#30272D] inline-flex items-center gap-1 hover:text-[#7A2E4D]"
                >
                  Lihat detail{' '}
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
