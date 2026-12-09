import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Percent, Banknote, Save, Wallet, Receipt, CheckCircle2, AlertTriangle, Users } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatAgencyFeeLabel, formatRupiah } from '../../lib/format';
import Avatar from '../../components/Avatar';
import EmptyState from '../../components/EmptyState';

export default function AgencyCommissionPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [talents, setTalents] = useState([]);
  const [financials, setFinancials] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [savedId, setSavedId] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [talRes, finRes] = await Promise.all([
        apiFetch('/agency/talents'),
        apiFetch('/agency/financials'),
      ]);
      const list = talRes.talents || [];
      setTalents(list);
      setFinancials(finRes);
      const initDrafts = {};
      list.forEach((t) => {
        initDrafts[t.id] = {
          agencyFeeType: t.agencyFeeType === 'FIXED' ? 'FIXED' : 'PERCENTAGE',
          commissionRate: t.defaultCommissionPct ?? 20,
          agencyFixedFee: t.agencyFixedFee || 300000,
        };
      });
      setDrafts(initDrafts);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateDraft = (talentId, patch) => {
    setDrafts((prev) => ({
      ...prev,
      [talentId]: {
        ...(prev[talentId] || { agencyFeeType: 'PERCENTAGE', commissionRate: 20, agencyFixedFee: 300000 }),
        ...patch,
      },
    }));
  };

  const handleSaveCommission = async (talent) => {
    const draft = drafts[talent.id] || {
      agencyFeeType: talent.agencyFeeType || 'PERCENTAGE',
      commissionRate: talent.defaultCommissionPct ?? 20,
      agencyFixedFee: talent.agencyFixedFee || 0,
    };
    setSavingId(talent.id);
    try {
      const res = await apiFetch(`/agency/talents/${talent.id}/commission`, {
        method: 'PUT',
        body: {
          agencyFeeType: draft.agencyFeeType,
          commissionRate: draft.agencyFeeType === 'PERCENTAGE' ? Number(draft.commissionRate) : 0,
          commissionPct: draft.agencyFeeType === 'PERCENTAGE' ? Number(draft.commissionRate) : 0,
          agencyFixedFee: draft.agencyFeeType === 'FIXED' ? Number(draft.agencyFixedFee) : 0,
        },
      });
      showToast(res.message);
      setSavedId(talent.id);
      setTimeout(() => {
        setSavedId((prev) => (prev === talent.id ? null : prev));
      }, 1800);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingId(null);
    }
  };

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat laporan komisi...</div>;

  const summary = financials?.summary || {};
  const items = financials?.items || [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <span className="text-xs font-bold text-[#695862]">{user?.name}</span>
        <h1 className="text-2xl font-extrabold text-[#30272D]">Komisi Talent & Laporan Keuangan</h1>
        <p className="text-sm text-[#695862]">
          Atur skema fee tiap talent (Persentase % atau Nominal Tetap Rp) dan klaim pendapatan agency dari pekerjaan selesai.
        </p>
      </div>

      {/* Hero Summary Card */}
      <div className="ch-card p-6 sm:p-7 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-sm font-bold text-[#695862]">Total Komisi & Fee Dihasilkan</span>
          <span className="ch-badge ch-badge-active">{summary.totalCompletedJobs || 0} job selesai</span>
        </div>
        <div className="text-3xl sm:text-4xl font-extrabold text-[#30272D]">
          {formatRupiah(summary.totalCommissionEarned || 0)}
        </div>
        <p className="text-xs text-[#695862]">
          Otomatis dihitung dari nilai bersih campaign (setelah biaya platform 5%) saat target KPI dikonfirmasi Brand. Perubahan skema fee langsung tersinkronisasi ke halaman Kemitraan & Klaim Reward talent.
        </p>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="p-4 rounded-2xl bg-[#DCFCE7]/55 border border-[#BBF7D0]">
            <div className="text-xs font-bold text-[#166534]">Komisi Sudah Dicairkan</div>
            <div className="text-lg font-extrabold text-[#166534] mt-0.5">
              {formatRupiah(summary.totalClaimed || 0)}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-[#F7D6D0]/70 border border-[#F0C2BA]">
            <div className="text-xs font-bold text-[#30272D]">Komisi Siap Diklaim</div>
            <div className="text-lg font-extrabold text-[#30272D] mt-0.5">
              {formatRupiah(summary.totalReadyToClaim || 0)}
            </div>
          </div>
        </div>
      </div>

      {/* Per-Talent Flexible Fee Editor */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Percent className="w-5 h-5 text-[#7A2E4D]" />
          <h2 className="text-lg font-extrabold text-[#30272D]">Pengaturan Fee per Talent</h2>
        </div>

        {talents.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Belum ada talent dalam roster"
            description="Undang kreator Independent atau buat akun talent baru untuk mengatur skema fee agency."
            action={
              <Link to="/agency/monitor?tab=roster" className="ch-btn ch-btn-primary ch-btn-sm">
                Buka Talent Roster
              </Link>
            }
          />
        ) : (
          <div className="ch-card divide-y divide-[#EFDBE0]">
            {talents.map((t) => {
              const draft = drafts[t.id] || {
                agencyFeeType: t.agencyFeeType === 'FIXED' ? 'FIXED' : 'PERCENTAGE',
                commissionRate: t.defaultCommissionPct ?? 20,
                agencyFixedFee: t.agencyFixedFee || 300000,
              };
              const isFixed = draft.agencyFeeType === 'FIXED';

              return (
                <div key={t.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Avatar src={t.avatarUrl} initials={t.avatarInitials} name={t.name} size="md" seed={t.id} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link to={`/agency/talents/${t.id}`} className="font-extrabold text-[#30272D] hover:underline">
                          {t.name}
                        </Link>
                        <span className="text-xs font-semibold text-[#7A2E4D]">@{t.username}</span>
                      </div>
                      <div className="text-xs text-[#695862]">
                        {t.category || 'Kreator'} · Aktif: {t.stats?.activeCount || 0} · Selesai:{' '}
                        {t.stats?.completedCount || 0}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                    {/* Toggle % vs Fixed Rp */}
                    <div className="inline-flex rounded-full bg-[#EFDBE0]/80 p-0.5">
                      <button
                        type="button"
                        onClick={() => updateDraft(t.id, { agencyFeeType: 'PERCENTAGE' })}
                        className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all ${
                          !isFixed ? 'bg-[#30272D] text-white' : 'text-[#5D4C56] hover:text-[#30272D]'
                        }`}
                      >
                        <Percent className="w-3 h-3" />
                        %
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDraft(t.id, { agencyFeeType: 'FIXED' })}
                        className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all ${
                          isFixed ? 'bg-[#30272D] text-white' : 'text-[#5D4C56] hover:text-[#30272D]'
                        }`}
                      >
                        <Banknote className="w-3 h-3" />
                        Fixed Rp
                      </button>
                    </div>

                    {isFixed ? (
                      <div className="relative w-36">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#695862]">
                          Rp
                        </span>
                        <input
                          type="number"
                          min={0}
                          step={25000}
                          value={draft.agencyFixedFee}
                          onChange={(e) => updateDraft(t.id, { agencyFixedFee: e.target.value })}
                          className="ch-input !py-2 pl-9 pr-2 text-sm font-extrabold"
                          aria-label={`Nominal fee tetap ${t.name}`}
                        />
                      </div>
                    ) : (
                      <div className="relative w-24">
                        <input
                          type="number"
                          min={0}
                          max={60}
                          step="0.5"
                          value={draft.commissionRate}
                          onChange={(e) => updateDraft(t.id, { commissionRate: e.target.value })}
                          className="ch-input !py-2 pr-7 text-sm font-extrabold text-center"
                          aria-label={`Persentase komisi ${t.name}`}
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#695862]">
                          %
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={savingId === t.id}
                      onClick={() => handleSaveCommission(t)}
                      className={`ch-btn ch-btn-sm min-w-[100px] ${
                        savedId === t.id
                          ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]'
                          : 'ch-btn-primary'
                      }`}
                    >
                      {savedId === t.id ? (
                        <span key="saved" className="inline-flex items-center gap-1.5 animate-pop-in">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Tersimpan
                        </span>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" />
                          {savingId === t.id ? 'Menyimpan...' : 'Simpan'}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Completed Jobs Commission Breakdown & Claim */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#30272D]">Dari Pekerjaan Selesai</h2>
        {items.length === 0 ? (
          <EmptyState
            title="Belum ada pekerjaan selesai"
            description="Komisi atau fee tetap dari campaign talent yang selesai akan tampil di sini."
          />
        ) : (
          <div className="ch-card divide-y divide-[#EFDBE0]">
            {items.map((item) => (
              <div key={item.collaborationId} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-extrabold text-[#30272D]">{item.talent?.name || 'Talent'}</h3>
                    {item.payout ? (
                      <span className="ch-badge ch-badge-done inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Masuk ✓
                      </span>
                    ) : (
                      <span className="ch-badge ch-badge-pending">Siap Diklaim</span>
                    )}
                  </div>
                  <p className="text-xs text-[#695862] mt-0.5">
                    {item.campaignTitle} · {item.brandName}
                  </p>
                  <p className="text-xs font-semibold text-[#7A2E4D] mt-1">
                    {item.agencyFeeType === 'FIXED'
                      ? `${formatAgencyFeeLabel(item)} (dari nilai bersih ${formatRupiah(item.netAfterPlatformFee || item.agreedReward)})`
                      : `${item.commissionPct}% × ${formatRupiah(item.netAfterPlatformFee || item.agreedReward)} (bersih setelah fee platform 5%)`}
                  </p>
                  {item.feeCapped && (
                    <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#92400E] bg-[#FEF3C7] px-2.5 py-1 rounded-xl">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Fee tetap dibatasi maksimal senilai bersih campaign agar tidak minus.
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-[#30272D]">{formatRupiah(item.commissionAmount)}</div>
                  </div>
                  {item.payout ? (
                    <Link to={`/payout/receipt/${item.payout.id}`} className="ch-btn ch-btn-secondary ch-btn-sm">
                      <Receipt className="w-3.5 h-3.5" />
                      Bukti
                    </Link>
                  ) : (
                    <Link to={`/payout/claim/${item.collaborationId}`} className="ch-btn ch-btn-berry ch-btn-sm">
                      <Wallet className="w-3.5 h-3.5" />
                      Klaim Komisi
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
