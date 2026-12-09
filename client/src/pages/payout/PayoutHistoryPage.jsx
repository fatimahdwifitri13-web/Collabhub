import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, CheckCircle2, Wallet } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { formatDateTimeID, formatRupiah } from '../../lib/format';
import EmptyState from '../../components/EmptyState';

export default function PayoutHistoryPage() {
  const { showToast } = useToast();
  const [payouts, setPayouts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/payouts')
      .then((res) => {
        setPayouts(res.payouts || []);
        setSummary(res.summary || {});
      })
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#30272D]">Riwayat Pencairan & Bukti Transaksi</h1>
        <p className="text-sm text-[#695862]">
          Arsip lengkap seluruh pencairan reward dan komisi Anda lengkap dengan bukti transaksi digital.
        </p>
      </div>

      {summary && (
        <div className="ch-card p-5 grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs font-bold text-[#695862]">Total Dicairkan</div>
            <div className="text-2xl font-extrabold text-[#166534] mt-0.5">
              {formatRupiah(summary.totalNetClaimed || 0)}
            </div>
          </div>
          <div className="border-l border-[#EFDBE0] pl-4">
            <div className="text-xs font-bold text-[#695862]">Jumlah Transaksi</div>
            <div className="text-2xl font-extrabold text-[#30272D] mt-0.5">{summary.payoutCount || 0}</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat arsip pencairan...</div>
      ) : payouts.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Belum ada riwayat pencairan"
          description="Bukti transaksi digital akan muncul otomatis setelah Anda melakukan klaim reward."
        />
      ) : (
        <div className="space-y-3">
          {payouts.map((p, idx) => (
            <Link
              key={p.id}
              to={`/payout/receipt/${p.id}`}
              style={{ '--stagger-i': Math.min(idx, 5) }}
              className="block ch-card ch-card-interactive ch-stagger p-5 flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold text-[#7A2E4D]">{p.transactionCode}</div>
                  <h3 className="font-extrabold text-[#30272D] truncate">{p.collaboration.campaign.title}</h3>
                  <div className="text-xs text-[#695862] mt-0.5">
                    {p.paymentMethod} · {p.providerName} ({p.accountNumber}) · {formatDateTimeID(p.createdAt)}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-extrabold text-[#166534]">{formatRupiah(p.netAmount)}</div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#30272D] mt-1">
                  <Receipt className="w-3.5 h-3.5" /> Bukti
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
