import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Globe, MapPin, CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import {
  formatCampaignPriceShort,
  formatCompactNumber,
  getCampaignPricingTag,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';

export default function BrandProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [brand, setBrand] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch(`/users/${id}`)
      .then((res) => setBrand(res.user))
      .catch(() => setBrand(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat profil Brand...</div>;
  if (!brand) return <EmptyState title="Profil Brand tidak ditemukan" />;

  const activeCampaigns = brand.brandStats?.activeCampaigns || [];

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
        <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
        Kembali
      </button>

      <div className="ch-card p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="flex items-center gap-4">
            <Avatar src={brand.avatarUrl} initials={brand.avatarInitials} name={brand.name} size="xl" seed={brand.id} />
            <div>
              <span className="ch-badge ch-badge-active mb-1.5">Brand Resmi</span>
              <h1 className="text-2xl font-extrabold text-[#30272D]">{brand.name}</h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#695862] mt-1">
                <span>{brand.category}</span>
                {brand.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {brand.city}
                  </span>
                )}
                {brand.websiteUrl && (
                  <a
                    href={brand.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#7A2E4D] font-bold hover:underline"
                  >
                    <Globe className="w-3.5 h-3.5" /> Website
                  </a>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="ch-panel-blush px-4 py-3 text-center min-w-[100px]">
              <div className="text-xl font-extrabold text-[#30272D]">{activeCampaigns.length}</div>
              <div className="text-[11px] font-semibold text-[#695862]">Campaign Aktif</div>
            </div>
            <div className="ch-panel-peach px-4 py-3 text-center min-w-[100px]">
              <div className="text-xl font-extrabold text-[#30272D]">
                {brand.brandStats?.completedCollabsCount || 0}
              </div>
              <div className="text-[11px] font-semibold text-[#30272D]">Kolaborasi Selesai</div>
            </div>
          </div>
        </div>
        {brand.bio && <p className="text-sm text-[#4A4A4A] mt-4 leading-relaxed">{brand.bio}</p>}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#30272D]">Campaign Terbuka dari {brand.name}</h2>
        {activeCampaigns.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="Belum ada campaign publik aktif"
            description="Brand ini belum memiliki campaign publik yang sedang dibuka saat ini."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeCampaigns.map((c) => (
              <Link
                key={c.id}
                to={`/campaigns/${c.id}`}
                className="group ch-card ch-card-interactive p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="ch-badge ch-badge-neutral">{c.platform}</span>
                    <div className="text-right">
                      <span className="block text-[10px] font-bold text-[#695862]">
                        {getCampaignPricingTag(c)}
                      </span>
                      <span className="font-extrabold text-sm text-[#7A2E4D] tabular-nums">
                        {formatCampaignPriceShort(c)}
                      </span>
                    </div>
                  </div>
                  <h3 className="font-extrabold text-[#30272D] mt-2">{c.title}</h3>
                  <p className="text-xs text-[#695862] mt-1 line-clamp-2">{c.brief}</p>
                </div>
                <div className="pt-3 border-t border-[#EFDBE0] flex items-center justify-between text-xs text-[#695862]">
                  <span>Target {formatCompactNumber(c.targetViews)} views</span>
                  <span className="font-bold text-[#30272D] inline-flex items-center gap-1">
                    Lihat Brief{' '}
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
