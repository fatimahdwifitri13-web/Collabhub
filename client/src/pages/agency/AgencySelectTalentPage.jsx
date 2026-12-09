import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Send, Users } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import {
  formatAgencyFeeLabel,
  formatCampaignPrice,
  formatCompactNumber,
  getCampaignPricingTag,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';

export default function AgencySelectTalentPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('inviteToken') || searchParams.get('token') || '';
  const requestTalentId = searchParams.get('requestTalentId') ? Number(searchParams.get('requestTalentId')) : null;
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [campaign, setCampaign] = useState(null);
  const [talents, setTalents] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const campEndpoint = inviteToken
      ? `/campaigns/${id}?inviteToken=${encodeURIComponent(inviteToken)}`
      : `/campaigns/${id}`;
    Promise.all([apiFetch(campEndpoint), apiFetch('/agency/talents')])
      .then(([campRes, talRes]) => {
        const camp = campRes.campaign;
        const roster = talRes.talents || [];
        setCampaign(camp);
        setTalents(roster);
        if (requestTalentId) {
          const submitted = new Set((camp?.agencyCollaborations || []).map((c) => c.influencerId));
          if (roster.some((t) => Number(t.id) === requestTalentId) && !submitted.has(requestTalentId)) {
            setSelectedIds([requestTalentId]);
          }
        }
      })
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [id, inviteToken, requestTalentId]);

  const alreadySubmittedIds = new Set(
    (campaign?.agencyCollaborations || []).map((c) => c.influencerId)
  );

  const toggle = (tid) => {
    if (alreadySubmittedIds.has(tid)) return;
    setSelectedIds((prev) =>
      prev.includes(tid) ? prev.filter((x) => x !== tid) : [...prev, tid]
    );
  };

  const handleSubmit = async () => {
    if (selectedIds.length === 0) {
      showToast('Pilih minimal satu talent terlebih dahulu.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const effectiveToken = inviteToken || campaign?.inviteToken || '';
      const res = await apiFetch('/collaborations/recommend', {
        method: 'POST',
        body: {
          campaignId: Number(id),
          talentIds: selectedIds,
          ...(effectiveToken ? { inviteToken: effectiveToken } : {}),
        },
      });
      showToast(res.message);
      navigate('/agency/monitor?tab=pending');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat daftar talent...</div>;
  if (!campaign) return <EmptyState title="Campaign tidak ditemukan" />;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
        <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
        Kembali ke Brief
      </button>

      <div className="ch-card p-5 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <span className="text-xs font-bold text-[#695862]">
            {campaign.brand?.name} · {campaign.platform}
          </span>
          <h1 className="text-xl font-extrabold text-[#30272D]">{campaign.title}</h1>
          <p className="text-xs text-[#695862] mt-0.5">
            Pilih satu atau beberapa talent dari roster Anda untuk direkomendasikan ke Brand.
          </p>
        </div>
        <div className="ch-panel-peach px-4 py-2 text-right">
          <div className="text-[11px] font-bold text-[#695862]">{getCampaignPricingTag(campaign)}</div>
          <div className="font-extrabold text-[#30272D]">{formatCampaignPrice(campaign)}</div>
        </div>
      </div>

      {talents.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Roster talent Anda masih kosong"
          description="Tambahkan atau undang kreator Independent terlebih dahulu sebelum merekomendasikan talent ke campaign Brand."
          action={
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <Link to="/agency/discover?tab=talent" className="ch-btn ch-btn-secondary ch-btn-sm">
                Cari Talent Independent
              </Link>
              <Link to="/agency/monitor?tab=roster" className="ch-btn ch-btn-primary ch-btn-sm">
                Kelola Talent Roster
              </Link>
            </div>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {talents.map((t) => {
              const disabled = alreadySubmittedIds.has(t.id);
              const selected = selectedIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggle(t.id)}
                  className={`w-full text-left ch-card p-4 sm:p-5 flex items-center justify-between gap-4 transition ${
                    disabled
                      ? 'opacity-60 cursor-not-allowed'
                      : selected
                      ? 'border-[#30272D] bg-[#F7D6D0]/45'
                      : 'hover:border-[#E2B4BD]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Avatar src={t.avatarUrl} initials={t.avatarInitials} name={t.name} size="md" seed={t.id} />
                    <div className="min-w-0">
                      <div className="font-extrabold text-[#30272D] flex items-center gap-2 flex-wrap">
                        <span>{t.name}</span>
                        <span className="text-xs font-semibold text-[#7A2E4D]">@{t.username}</span>
                        <span className="ch-badge ch-badge-neutral text-[10px]">
                          {formatAgencyFeeLabel(t)}
                        </span>
                      </div>
                      <div className="text-xs text-[#695862] mt-0.5">
                        {t.category || 'Kreator'} · {formatCompactNumber(t.stats?.totalFollowers || 0)} pengikut · ER{' '}
                        {t.stats?.avgEr || 0}%
                      </div>
                    </div>
                  </div>

                  {disabled ? (
                    <span className="ch-badge ch-badge-done shrink-0">Sudah Diajukan</span>
                  ) : (
                    <div
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        selected ? 'bg-[#30272D] border-[#30272D] text-white' : 'border-[#E2B4BD]'
                      }`}
                    >
                      {selected && <CheckCircle2 className="w-4 h-4" />}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="sticky bottom-20 md:bottom-4 bg-white/95 backdrop-blur p-4 rounded-3xl border-[1.5px] border-[#EFDBE0] shadow-lg flex items-center justify-between gap-3">
            <div className="text-sm font-bold text-[#30272D]">{selectedIds.length} talent dipilih</div>
            <button
              type="button"
              disabled={selectedIds.length === 0 || submitting}
              onClick={handleSubmit}
              className="ch-btn ch-btn-primary"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Mengirim Rekomendasi...' : `Rekomendasikan (${selectedIds.length}) Talent`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
