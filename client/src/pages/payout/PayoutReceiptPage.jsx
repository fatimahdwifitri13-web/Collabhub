import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Receipt, Copy, Clock } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatAgencyFeeLabel, formatDateTimeID, formatRupiah } from '../../lib/format';
import EmptyState from '../../components/EmptyState';

export default function PayoutReceiptPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [payout, setPayout] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    apiFetch(`/payouts/${id}`)
      .then((res) => setPayout(res.payout))
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [id]);

  const copyCode = () => {
    if (!payout) return;
    navigator.clipboard?.writeText(payout.transactionCode);
    setCopied(true);
    showToast(`Kode transaksi ${payout.transactionCode} disalin!`);
    setTimeout(() => setCopied(false), 1500);
  };

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat bukti transaksi...</div>;
  if (!payout) return <EmptyState title="Bukti transaksi tidak ditemukan" />;

  const isDisbursed = ['PROCESSED', 'DISBURSED', 'COMPLETED'].includes(payout.status);
  const completedSteps = isDisbursed ? 3 : 2;
  const progressPct = isDisbursed ? 100 : 66;

  const journeySteps = [
    {
      num: 1,
      title: 'Target tercapai',
      subtitle: 'Terkonfirmasi Brand',
      done: true,
    },
    {
      num: 2,
      title: 'Klaim dikirim',
      subtitle: 'Data rekening valid',
      done: true,
    },
    {
      num: 3,
      title: 'Pencairan',
      subtitle: isDisbursed ? 'Berhasil dicairkan' : 'Sedang diproses',
      done: isDisbursed,
    },
  ];

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
          <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
          Payout
        </button>
        <span className="ch-badge ch-badge-done">
          {completedSteps} dari 3 · Bukti Digital
        </span>
      </div>

      {/* Plum Receipt Hero */}
      <div className="ch-hero-plum p-7 text-center space-y-3">
        <div className="w-16 h-16 mx-auto rounded-full bg-[#DCFCE7] text-[#166534] flex items-center justify-center ring-8 ring-white/10 animate-pop-in">
          <Check className="w-8 h-8 stroke-[3]" />
        </div>
        <div>
          <span className="inline-block px-3.5 py-1 rounded-full bg-white/15 text-[#F7D6D0] text-[11px] font-extrabold uppercase tracking-wider">
            {isDisbursed ? 'Pencairan Berhasil' : 'Klaim Terkirim'}
          </span>
        </div>
        <h1 className="text-lg font-bold text-[#EFDBE0]">
          {isDisbursed ? 'Dana berhasil dicairkan!' : 'Klaim berhasil dikirim!'}
        </h1>
        <div className="text-4xl font-extrabold text-white tracking-tight tabular-nums">
          {formatRupiah(payout.netAmount)}
        </div>
        <p className="text-xs text-[#EFDBE0]">
          {isDisbursed
            ? `Dana telah dicairkan ke ${payout.providerName} (${payout.accountNumber}).`
            : 'Pencairan sedang diproses ke rekening tujuan Anda.'}
        </p>

        <button
          type="button"
          onClick={copyCode}
          className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-mono font-bold transition-all duration-150 active:scale-[0.97] ${
            copied ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-white/10 hover:bg-white/20 text-white'
          }`}
        >
          {copied ? (
            <span key="copied" className="inline-flex items-center gap-1.5 animate-pop-in font-sans">
              <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5" aria-hidden="true">
                <path
                  d="M5 13l4.5 4.5L19 7.5"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-check-draw"
                />
              </svg>
              Tersalin
            </span>
          ) : (
            <>
              {payout.transactionCode}
              <Copy className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>

      {/* Unified 3-Step Perjalanan Payout Card */}
      <div className="ch-card p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 text-xs font-bold">
          <span className="text-[#30272D]">Perjalanan Payout</span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
              isDisbursed
                ? 'bg-[#DCFCE7] text-[#166534]'
                : 'bg-[#FAF0F2] text-[#7A2E4D]'
            }`}
          >
            {completedSteps}/3 tahap selesai
          </span>
        </div>

        {/* Continuous Progress Track */}
        <div className="w-full h-1.5 rounded-full bg-[#F4E4E7] overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-500 ease-out ${
              isDisbursed
                ? 'bg-[#166534]'
                : 'bg-gradient-to-r from-[#C98696] to-[#7A2E4D]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* 3 Step Nodes */}
        <div className="grid grid-cols-3 gap-2 pt-0.5">
          {journeySteps.map((step) => (
            <div key={step.num} className="flex items-start gap-2 min-w-0">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-extrabold ${
                  step.done
                    ? isDisbursed
                      ? 'bg-[#166534] text-white'
                      : 'bg-[#7A2E4D] text-white'
                    : 'bg-[#FAF0F2] text-[#7A2E4D] border border-[#E2B4BD]'
                }`}
              >
                {step.done ? <Check className="w-3 h-3 stroke-[3]" /> : <Clock className="w-3 h-3" />}
              </span>
              <div className="min-w-0">
                <div
                  className={`text-[11px] sm:text-xs font-bold leading-tight truncate ${
                    step.done ? 'text-[#30272D]' : 'text-[#695862]'
                  }`}
                >
                  {step.title}
                </div>
                <div className="text-[10px] text-[#695862] mt-0.5 truncate">{step.subtitle}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Full Digital Receipt Breakdown */}
      <div className="ch-card p-6 space-y-3 text-sm">
        <div className="flex items-center gap-2 font-extrabold text-[#30272D] pb-2 border-b border-[#EFDBE0]">
          <Receipt className="w-4 h-4 text-[#7A2E4D]" />
          Rincian Bukti Transaksi
        </div>

        <div className="flex justify-between gap-2">
          <span className="text-[#695862]">ID Transaksi</span>
          <span className="font-mono font-bold text-[#30272D]">{payout.transactionCode}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#695862]">Waktu Transaksi</span>
          <span className="font-semibold text-[#30272D]">{formatDateTimeID(payout.createdAt)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#695862]">Campaign</span>
          <span className="font-bold text-[#30272D] text-right">{payout.collaboration.campaign.title}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#695862]">Tujuan Pencairan</span>
          <span className="font-bold text-[#30272D] text-right">
            {payout.paymentMethod} · {payout.providerName} ({payout.accountNumber})
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#695862]">Atas Nama</span>
          <span className="font-semibold text-[#30272D]">{payout.accountHolder}</span>
        </div>

        <div className="pt-3 border-t border-[#EFDBE0] space-y-1.5">
          <div className="flex justify-between">
            <span className="text-[#695862]">Nilai Bruto Campaign</span>
            <span className="font-bold text-[#30272D]">{formatRupiah(payout.grossAmount)}</span>
          </div>
          {payout.platformFeeAmount > 0 && (
            <div className="flex justify-between">
              <span className="text-[#695862]">Biaya Platform ({payout.platformFeePct}%)</span>
              <span className="font-semibold text-[#9F1239]">- {formatRupiah(payout.platformFeeAmount)}</span>
            </div>
          )}
          {payout.agencyCommissionAmount > 0 && (
            <div className="flex justify-between">
              <span className="text-[#695862]">Potongan Agency ({formatAgencyFeeLabel(payout)})</span>
              <span className={`font-semibold ${payout.recipientType === 'AGENCY' ? 'text-[#166534]' : 'text-[#9F1239]'}`}>
                {payout.recipientType === 'AGENCY' ? '' : '- '}
                {formatRupiah(payout.agencyCommissionAmount)}
              </span>
            </div>
          )}
          <div className="pt-2 border-t border-[#EFDBE0] flex justify-between font-extrabold text-base">
            <span className="text-[#30272D]">Total Dicairkan (Net)</span>
            <span className="text-[#166534]">{formatRupiah(payout.netAmount)}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <Link
          to={`/monitor/${payout.collaborationId}?tab=pencapaian`}
          className="ch-btn ch-btn-primary flex-1 py-3.5"
        >
          Kembali ke Pencapaian
        </Link>
        <Link
          to={user.role === 'AGENCY' ? '/agency/commission' : '/payout/history'}
          className="ch-btn ch-btn-secondary flex-1 py-3.5"
        >
          Lihat Riwayat Pencairan
        </Link>
      </div>
    </div>
  );
}
