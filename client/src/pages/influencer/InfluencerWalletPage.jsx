import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, Receipt, ArrowRight, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { formatAgencyFeeLabel, formatDateTimeID, formatRupiah } from '../../lib/format';
import EmptyState from '../../components/EmptyState';

export default function InfluencerWalletPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/payouts')
      .then(setData)
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat dompet & penghasilan...</div>;

  const summary = data?.summary || {};
  const ready = data?.readyToClaim || [];
  const payouts = data?.payouts || [];

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#30272D]">Dompet & Riwayat Penghasilan</h1>
        <p className="text-sm text-[#695862]">
          Ringkasan pendapatan bruto, potongan biaya platform 5%, komisi management, dan riwayat pencairan Anda.
        </p>
      </div>

      {/* Hero Available Balance */}
      <div className="ch-hero-plum p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#F7D6D0]">Saldo Bersih Siap Diklaim</span>
          <div className="text-3xl sm:text-4xl font-extrabold text-white mt-1">
            {formatRupiah(summary.availableToClaim || 0)}
          </div>
          <p className="text-xs text-[#EFDBE0] mt-1.5">
            {ready.length} campaign selesai menunggu klaim pencairan ke rekening bank / e-wallet Anda.
          </p>
        </div>
        {ready.length > 0 && (
          <Link to={`/payout/claim/${ready[0].collaborationId}`} className="ch-btn ch-btn-soft shrink-0">
            <Wallet className="w-4 h-4" />
            Klaim Reward Sekarang
          </Link>
        )}
      </div>

      {/* Deduction Breakdown Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="ch-card p-4">
          <div className="text-xs font-bold text-[#695862]">Total Bruto</div>
          <div className="text-lg font-extrabold text-[#30272D] mt-1">{formatRupiah(summary.totalGross || 0)}</div>
        </div>
        <div className="ch-card p-4">
          <div className="text-xs font-bold text-[#695862]">Platform Fee (5%)</div>
          <div className="text-lg font-extrabold text-[#9F1239] mt-1">- {formatRupiah(summary.totalPlatformFee || 0)}</div>
        </div>
        <div className="ch-card p-4">
          <div className="text-xs font-bold text-[#695862]">Komisi Agency</div>
          <div className="text-lg font-extrabold text-[#9F1239] mt-1">- {formatRupiah(summary.totalAgencyCommission || 0)}</div>
        </div>
        <div className="ch-card p-4 bg-[#DCFCE7]/50 border-[#BBF7D0]">
          <div className="text-xs font-bold text-[#166534]">Sudah Dicairkan</div>
          <div className="text-lg font-extrabold text-[#166534] mt-1">{formatRupiah(summary.totalNetClaimed || 0)}</div>
        </div>
      </div>

      {/* Ready to Claim List */}
      {ready.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-[#30272D]">Reward Siap Diklaim ({ready.length})</h2>
          <div className="space-y-3">
            {ready.map((item) => (
              <div key={item.collaborationId} className="ch-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-[#695862]">{item.brandName}</div>
                  <h3 className="font-extrabold text-[#30272D]">{item.campaignTitle}</h3>
                  <div className="text-xs text-[#695862] mt-1">
                    Bruto {formatRupiah(item.breakdown.grossAmount)} · Fee 5% ({formatRupiah(item.breakdown.platformFeeAmount)})
                    {item.breakdown.agencyCommissionAmount > 0 &&
                      ` · ${formatAgencyFeeLabel(item.breakdown)} (${formatRupiah(item.breakdown.agencyCommissionAmount)})`}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="text-[11px] font-bold text-[#695862]">Bersih Diterima</div>
                    <div className="text-base font-extrabold text-[#166534]">{formatRupiah(item.breakdown.netAmount)}</div>
                  </div>
                  <Link to={`/payout/claim/${item.collaborationId}`} className="group ch-btn ch-btn-berry ch-btn-sm">
                    Klaim{' '}
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Payout History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[#30272D]">Riwayat Pencairan ({payouts.length})</h2>
          <Link
            to="/payout/history"
            className="group text-xs font-bold text-[#7A2E4D] hover:underline inline-flex items-center gap-1"
          >
            Buka Arsip Lengkap{' '}
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
          </Link>
        </div>

        {payouts.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="Belum ada riwayat pencairan"
            description="Setelah Anda mengklaim reward campaign selesai, bukti transaksi digital akan tersimpan di sini."
          />
        ) : (
          <div className="space-y-3">
            {payouts.map((p) => (
              <Link
                key={p.id}
                to={`/payout/receipt/${p.id}`}
                className="block ch-card ch-card-interactive p-5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm text-[#30272D] truncate">
                      {p.collaboration.campaign.title}
                    </div>
                    <div className="text-xs text-[#695862]">
                      {p.transactionCode} · {p.providerName} ({p.accountNumber}) · {formatDateTimeID(p.createdAt)}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-extrabold text-[#166534]">{formatRupiah(p.netAmount)}</div>
                  <span className="text-[11px] font-bold text-[#7A2E4D]">Lihat Bukti →</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
