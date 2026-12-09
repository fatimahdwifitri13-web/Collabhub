import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Building, Smartphone, ShieldCheck, ChevronRight, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatAgencyFeeLabel, formatRupiah } from '../../lib/format';
import EmptyState from '../../components/EmptyState';

const BANK_PROVIDERS = ['BCA', 'Mandiri', 'BNI', 'BRI', 'CIMB Niaga', 'BSI'];
const EWALLET_PROVIDERS = ['GoPay', 'OVO', 'DANA', 'ShopeePay'];

export default function PayoutClaimPage() {
  const { collaborationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer');
  const [providerName, setProviderName] = useState('BCA');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState(user?.name || '');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch(`/payouts/preview/${collaborationId}`)
      .then((res) => {
        if (res.existingPayout) {
          navigate(`/payout/receipt/${res.existingPayout.id}`, { replace: true });
          return;
        }
        setPreview(res);
      })
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [collaborationId]);

  const handleMethodChange = (method) => {
    setPaymentMethod(method);
    setProviderName(method === 'Bank Transfer' ? BANK_PROVIDERS[0] : EWALLET_PROVIDERS[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch('/payouts/claim', {
        method: 'POST',
        body: {
          collaborationId: Number(collaborationId),
          paymentMethod,
          providerName,
          accountNumber,
          accountHolder,
        },
      });
      showToast(res.message);
      navigate(`/payout/receipt/${res.payout.id}`, { replace: true });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Menghitung rincian payout...</div>;
  if (!preview) return <EmptyState title="Pencairan tidak tersedia" />;

  const { collaboration: col, recipientType, breakdown } = preview;
  const isAgency = recipientType === 'AGENCY';
  const providers = paymentMethod === 'Bank Transfer' ? BANK_PROVIDERS : EWALLET_PROVIDERS;

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
          <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
          Payout
        </button>
        <span className="ch-badge ch-badge-active">1 dari 2</span>
      </div>

      {/* Slim Horizontal 3-Step Indicator with Smooth Progress Track */}
      <div className="rounded-2xl bg-white/85 border border-[#EFDBE0] px-3.5 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-[#30272D]">
            <span className="w-5 h-5 rounded-full bg-[#7A2E4D] text-white flex items-center justify-center text-[10px]">
              1
            </span>
            Target tercapai
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[#E2B4BD] shrink-0" />
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#695862]">
            <span className="w-5 h-5 rounded-full bg-[#F7D6D0] text-[#30272D] flex items-center justify-center text-[10px] font-bold">
              2
            </span>
            Klaim dikirim
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-[#E2B4BD] shrink-0" />
          <span className="inline-flex items-center gap-1.5 font-medium text-[#858585]">
            <span className="w-5 h-5 rounded-full bg-[#FAF0F2] text-[#858585] flex items-center justify-center text-[10px] font-bold">
              3
            </span>
            Pencairan
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[#F4E4E7] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#C98696] to-[#7A2E4D] transition-[width] duration-500 ease-out"
            style={{ width: submitting ? '66%' : '33%' }}
          />
        </div>
      </div>

      {/* Plum Celebration Hero */}
      <div className="ch-hero-plum p-6 text-center space-y-2.5 relative overflow-hidden">
        <div className="w-14 h-14 mx-auto rounded-full bg-[#E2B4BD] text-[#30272D] flex items-center justify-center ring-8 ring-white/10">
          <Check className="w-7 h-7 stroke-[3]" />
        </div>
        <div>
          <span className="inline-block px-3.5 py-1 rounded-full bg-white/15 text-[#F7D6D0] text-[11px] font-extrabold uppercase tracking-wider">
            Target Tercapai
          </span>
        </div>
        <h1 className="text-base font-bold text-[#EFDBE0]">
          {isAgency ? 'Komisi Agency siap diklaim!' : 'Reward siap diklaim!'}
        </h1>
        <div className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          {formatRupiah(breakdown.netAmount)}
        </div>
        <p className="text-xs text-[#EFDBE0]">
          {isAgency
            ? `Bagian ${formatAgencyFeeLabel(breakdown)} dari pencapaian talent ${col.influencer.name}.`
            : 'Hasil kerja kerasmu sudah siap dicairkan secara transparan.'}
        </p>
      </div>

      {/* Unified Card: Transparent Breakdown + Payout Destination Form */}
      <div className="ch-card p-6 space-y-6">
        {/* Section 1: Transparent Calculation Breakdown */}
        <div className="space-y-3">
          <h2 className="font-extrabold text-sm text-[#30272D]">Rincian Transparan Reward</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-[#695862]">Campaign</span>
              <span className="font-bold text-[#30272D] text-right">{col.campaign.title}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#695862]">Pencapaian Views</span>
              <span className="font-bold text-[#30272D]">
                {col.views.toLocaleString('id-ID')} / {col.campaign.targetViews.toLocaleString('id-ID')} views
              </span>
            </div>
            <div className="pt-2 border-t border-[#EFDBE0] flex justify-between">
              <span className="text-[#695862]">Nilai Bruto Campaign (Gross)</span>
              <span className="font-bold text-[#30272D]">{formatRupiah(breakdown.grossAmount)}</span>
            </div>

            {!isAgency && (
              <div className="flex justify-between">
                <span className="text-[#695862]">Biaya Transaksi Platform ({breakdown.platformFeePct}%)</span>
                <span className="font-semibold text-[#9F1239]">- {formatRupiah(breakdown.platformFeeAmount)}</span>
              </div>
            )}

            {(breakdown.agencyCommissionAmount > 0 || breakdown.agencyCommissionPct > 0 || breakdown.agencyFixedFee > 0) && (
              <div className="flex justify-between gap-2">
                <span className="text-[#695862]">
                  {formatAgencyFeeLabel(breakdown)}
                  {col.agency ? ` · ${col.agency.name}` : ''}
                </span>
                <span className={`font-semibold ${isAgency ? 'text-[#166534]' : 'text-[#9F1239]'}`}>
                  {isAgency ? '' : '- '}
                  {formatRupiah(breakdown.agencyCommissionAmount)}
                </span>
              </div>
            )}

            {breakdown.feeCapped && (
              <div className="p-3 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-xs font-semibold text-[#92400E] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Fee tetap agency ({formatRupiah(breakdown.agencyFixedFee)}) melebihi nilai bersih campaign setelah biaya platform ({formatRupiah(breakdown.netAfterPlatformFee)}), sehingga dibatasi maksimal sebesar nilai bersih agar tidak minus.
                </span>
              </div>
            )}

            <div className="pt-2.5 border-t border-[#EFDBE0] flex justify-between items-center text-base font-extrabold">
              <span className="text-[#30272D]">Total Bersih Diterima (Net)</span>
              <span className="text-[#166534]">{formatRupiah(breakdown.netAmount)}</span>
            </div>
          </div>
        </div>

        {/* Section 2: Payout Destination Form */}
        <form onSubmit={handleSubmit} className="pt-6 border-t border-[#EFDBE0] space-y-4">
          <h2 className="font-extrabold text-sm text-[#30272D]">Rekening / E-Wallet Tujuan Pencairan</h2>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleMethodChange('Bank Transfer')}
              className={`p-3.5 rounded-2xl border-[1.5px] font-bold text-xs flex items-center justify-center gap-2 ${
                paymentMethod === 'Bank Transfer'
                  ? 'bg-[#30272D] text-white border-[#30272D]'
                  : 'bg-white text-[#695862] border-[#EFDBE0]'
              }`}
            >
              <Building className="w-4 h-4" />
              Bank Transfer
            </button>
            <button
              type="button"
              onClick={() => handleMethodChange('E-Wallet')}
              className={`p-3.5 rounded-2xl border-[1.5px] font-bold text-xs flex items-center justify-center gap-2 ${
                paymentMethod === 'E-Wallet'
                  ? 'bg-[#30272D] text-white border-[#30272D]'
                  : 'bg-white text-[#695862] border-[#EFDBE0]'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              E-Wallet
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
              {paymentMethod === 'Bank Transfer' ? 'Pilih Bank' : 'Pilih E-Wallet'}
            </label>
            <select value={providerName} onChange={(e) => setProviderName(e.target.value)} className="ch-select">
              {providers.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
              {paymentMethod === 'Bank Transfer' ? 'Nomor Rekening' : 'Nomor HP E-Wallet'}
            </label>
            <input
              type="text"
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder={paymentMethod === 'Bank Transfer' ? 'Contoh: 8420193847' : 'Contoh: 081234567890'}
              className="ch-input"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
              Nama Pemilik Rekening / Akun
            </label>
            <input
              type="text"
              required
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              placeholder="Sesuai buku tabungan / e-wallet"
              className="ch-input"
            />
          </div>

          <button type="submit" disabled={submitting} className="ch-btn ch-btn-berry w-full py-3.5">
            {submitting ? 'Memproses Klaim...' : 'Klaim Reward Sekarang'}
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#695862]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#166534]" />
            Pencairan mulai diproses segera setelah Anda mengirimkan klaim.
          </div>
        </form>
      </div>
    </div>
  );
}
