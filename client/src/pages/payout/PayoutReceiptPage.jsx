import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Receipt, Copy } from 'lucide-react';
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

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => navigate(-1)} className="group ch-btn ch-btn-secondary ch-btn-sm">
          <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
          Payout
        </button>
        <span className="ch-badge ch-badge-done">2 dari 2 · Bukti Digital</span>
      </div>

      {/* Plum Receipt Hero matching Figma Payout · Klaim dikirim.pdf */}
      <div className="ch-hero-plum p-7 text-center space-y-3">
        <div className="w-16 h-16 mx-auto rounded-full bg-[#E2B4BD] text-[#30272D] flex items-center justify-center ring-8 ring-white/10">
          <Check className="w-8 h-8 stroke-[3]" />
        </div>
        <div>
          <span className="inline-block px-3.5 py-1 rounded-full bg-white/15 text-[#F7D6D0] text-[11px] font-extrabold uppercase tracking-wider">
            Klaim Terkirim
          </span>
        </div>
        <h1 className="text-lg font-bold text-[#EFDBE0]">Klaim berhasil dikirim!</h1>
        <div className="text-4xl font-extrabold text-white tracking-tight">
          {formatRupiah(payout.netAmount)}
        </div>
        <p className="text-xs text-[#EFDBE0]">Pencairan sedang diproses ke rekening tujuan Anda.</p>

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

      {/* 3-step progress bar: 2/3 tahap selesai */}
      <div className="ch-card p-5 space-y-3">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-[#30272D]">Perjalanan Payout</span>
          <span className="text-[#7A2E4D]">2/3 tahap selesai</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="h-1.5 rounded-full bg-[#7A2E4D]" />
            <div className="text-[11px] font-bold text-[#30272D] mt-1.5">Target tercapai</div>
          </div>
          <div>
            <div className="h-1.5 rounded-full bg-[#7A2E4D]" />
            <div className="text-[11px] font-bold text-[#30272D] mt-1.5">Klaim dikirim</div>
          </div>
          <div>
            <div className="h-1.5 rounded-full bg-[#E2B4BD]" />
            <div className="text-[11px] font-semibold text-[#695862] mt-1.5">Pencairan</div>
          </div>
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
