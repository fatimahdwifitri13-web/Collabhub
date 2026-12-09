import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Globe, Users, ArrowRight } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatCompactNumber } from '../../lib/format';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';

export default function AgencyProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [agency, setAgency] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch(`/users/${id}`)
      .then((res) => setAgency(res.user))
      .catch(() => setAgency(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat profil Agency...</div>;
  if (!agency) return <EmptyState title="Profil Agency tidak ditemukan" />;

  const talents = agency.talents || [];

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
        <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
        Kembali
      </button>

      <div className="ch-card p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar src={agency.avatarUrl} initials={agency.avatarInitials} name={agency.name} size="xl" seed={agency.id} />
            <div>
              <span className="ch-badge ch-badge-active mb-1.5">Agency / Management</span>
              <h1 className="text-2xl font-extrabold text-[#30272D]">{agency.name}</h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#695862] mt-1">
                <span>{agency.category}</span>
                {agency.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {agency.city}
                  </span>
                )}
                {agency.websiteUrl && (
                  <a
                    href={agency.websiteUrl}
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
              <div className="text-xl font-extrabold text-[#30272D]">{talents.length}</div>
              <div className="text-[11px] font-semibold text-[#695862]">Roster Talent</div>
            </div>
            <div className="ch-panel-peach px-4 py-3 text-center min-w-[100px]">
              <div className="text-xl font-extrabold text-[#30272D]">
                {agency.agencyStats?.completedCollabsCount || 0}
              </div>
              <div className="text-[11px] font-semibold text-[#30272D]">Job Selesai</div>
            </div>
          </div>
        </div>
        {agency.bio && <p className="text-sm text-[#4A4A4A] mt-4 leading-relaxed">{agency.bio}</p>}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#30272D]">Roster Talent di Bawah Naungan {agency.name}</h2>
        {talents.length === 0 ? (
          <EmptyState icon={Users} title="Belum ada talent dalam roster" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {talents.map((t) => {
              const totalFollowers = (t.socialAccounts || []).reduce((acc, s) => acc + s.followers, 0);
              const avgEr = t.socialAccounts?.length
                ? (t.socialAccounts.reduce((acc, s) => acc + s.engagementRate, 0) / t.socialAccounts.length).toFixed(1)
                : '0.0';
              return (
                <Link
                  key={t.id}
                  to={`/creators/${t.id}`}
                  className="group ch-card ch-card-interactive p-5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Avatar src={t.avatarUrl} initials={t.avatarInitials} name={t.name} size="md" seed={t.id} />
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-[#30272D] truncate">{t.name}</h3>
                      <p className="text-xs text-[#695862]">{t.category} · {t.city}</p>
                      <div className="flex items-center gap-2 mt-1.5 text-xs font-bold text-[#30272D]">
                        <span>{formatCompactNumber(totalFollowers)} pengikut</span>
                        <span className="text-[#E2B4BD]">•</span>
                        <span>ER {avgEr}%</span>
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#695862] shrink-0 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
