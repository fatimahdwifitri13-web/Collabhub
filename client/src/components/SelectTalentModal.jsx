import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Send, Users } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useToast } from '../context/ToastContext';
import {
  formatAgencyFeeLabel,
  formatCampaignPrice,
  formatCompactNumber,
  getCampaignPricingTag,
} from '../lib/format';
import Avatar from './Avatar';
import Modal from './Modal';
import EmptyState from './EmptyState';

export default function SelectTalentModal({
  open,
  onClose,
  campaign,
  inviteToken = '',
  defaultSelectedTalentId = null,
  onRecommended,
}) {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [talents, setTalents] = useState([]);
  const [alreadySubmittedIds, setAlreadySubmittedIds] = useState(new Set());
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !campaign?.id) return;
    let active = true;
    setLoading(true);
    setSelectedIds([]);

    const effectiveToken = inviteToken || campaign.inviteToken || '';
    const campEndpoint = effectiveToken
      ? `/campaigns/${campaign.id}?inviteToken=${encodeURIComponent(effectiveToken)}`
      : `/campaigns/${campaign.id}`;

    Promise.all([apiFetch('/agency/talents'), apiFetch(campEndpoint)])
      .then(([talRes, campRes]) => {
        if (!active) return;
        const roster = talRes.talents || [];
        setTalents(roster);
        const submitted = new Set(
          (campRes.campaign?.agencyCollaborations || []).map((c) => c.influencerId)
        );
        setAlreadySubmittedIds(submitted);

        if (defaultSelectedTalentId) {
          const reqId = Number(defaultSelectedTalentId);
          if (roster.some((t) => Number(t.id) === reqId) && !submitted.has(reqId)) {
            setSelectedIds([reqId]);
          }
        }
      })
      .catch((err) => {
        if (active) showToast(err.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, campaign?.id, inviteToken, defaultSelectedTalentId]);

  const toggle = (tid) => {
    if (alreadySubmittedIds.has(tid)) return;
    setSelectedIds((prev) =>
      prev.includes(tid) ? prev.filter((x) => x !== tid) : [...prev, tid]
    );
  };

  const handleSubmit = async () => {
    if (!campaign?.id || selectedIds.length === 0) return;
    setSubmitting(true);
    try {
      const effectiveToken = inviteToken || campaign.inviteToken || '';
      const res = await apiFetch('/collaborations/recommend', {
        method: 'POST',
        body: {
          campaignId: Number(campaign.id),
          talentIds: selectedIds,
          ...(effectiveToken ? { inviteToken: effectiveToken } : {}),
        },
      });
      showToast(res.message);
      if (onRecommended) await onRecommended();
      onClose();
      navigate('/agency/monitor?tab=pending');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pilih Talent untuk Campaign"
      subtitle="Rekomendasikan satu atau beberapa talent roster Anda secara langsung."
      maxWidth="max-w-xl"
    >
      {campaign && (
        <div className="space-y-4">
          {/* Compact Campaign Summary */}
          <div className="p-3.5 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#695862]">
                {campaign.brand?.name || 'Brand'} · {campaign.platform}
              </div>
              <div className="font-extrabold text-sm text-[#30272D] truncate">{campaign.title}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] font-bold text-[#695862]">{getCampaignPricingTag(campaign)}</div>
              <div className="text-sm font-extrabold text-[#7A2E4D] tabular-nums">
                {formatCampaignPrice(campaign)}
              </div>
            </div>
          </div>

          {/* Talent Checklist */}
          {loading ? (
            <div className="py-8 text-center text-xs text-[#695862]">Memuat daftar talent roster...</div>
          ) : talents.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Roster talent masih kosong"
              description="Tambahkan atau undang kreator Independent terlebih dahulu untuk merekomendasikan talent."
              action={
                <Link
                  to="/agency/monitor?tab=roster"
                  onClick={onClose}
                  className="ch-btn ch-btn-primary ch-btn-sm"
                >
                  Kelola Talent Roster
                </Link>
              }
            />
          ) : (
            <>
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {talents.map((t) => {
                  const disabled = alreadySubmittedIds.has(t.id);
                  const selected = selectedIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggle(t.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors duration-150 ${
                        disabled
                          ? 'opacity-60 cursor-not-allowed bg-[#FAF0F2]/60 border-[#EFDBE0]'
                          : selected
                          ? 'border-[#30272D] bg-[#F7D6D0]/45'
                          : 'bg-white border-[#EFDBE0] hover:border-[#3D2430]/35'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <Avatar src={t.avatarUrl} initials={t.avatarInitials} name={t.name} size="sm" seed={t.id} />
                          <span
                            title={t.isAvailable ? 'Tersedia' : 'Sibuk'}
                            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                              t.isAvailable ? 'bg-emerald-500' : 'bg-amber-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-sm text-[#30272D] truncate">{t.name}</span>
                            <span className="text-xs font-semibold text-[#7A2E4D]">@{t.username}</span>
                            {defaultSelectedTalentId && Number(t.id) === Number(defaultSelectedTalentId) && (
                              <span className="ch-badge ch-badge-pending text-[10px]">Meminta Diajukan</span>
                            )}
                            <span className="ch-badge ch-badge-active text-[10px]">
                              {formatAgencyFeeLabel(t)}
                            </span>
                          </div>
                          <div className="text-xs text-[#695862] mt-0.5 tabular-nums">
                            {formatCompactNumber(t.stats?.totalFollowers || 0)} Followers · {t.stats?.avgEr || 0}% ER
                          </div>
                        </div>
                      </div>

                      {disabled ? (
                        <span className="ch-badge ch-badge-done text-[11px] shrink-0">Sudah Diajukan</span>
                      ) : (
                        <div
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                            selected ? 'bg-[#30272D] border-[#30272D] text-white' : 'border-[#E2B4BD]'
                          }`}
                        >
                          {selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Sticky Footer Action Bar */}
              <div className="sticky bottom-0 pt-3 border-t border-[#EFDBE0] bg-white flex items-center justify-between gap-3">
                <span className="text-xs font-extrabold text-[#30272D] tabular-nums">
                  {selectedIds.length} talent dipilih
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={onClose} className="ch-btn ch-btn-secondary ch-btn-sm">
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={selectedIds.length === 0 || submitting}
                    onClick={handleSubmit}
                    className="ch-btn ch-btn-primary ch-btn-sm"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting ? 'Mengirim...' : `Rekomendasikan (${selectedIds.length}) Talent`}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
