import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Handshake, Building2, Percent, Check, X, ShieldCheck, LogOut, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  calculateAgencyFeePreview,
  formatAgencyFeeLabel,
  formatDateID,
  formatRupiah,
  isManagedUser,
} from '../../lib/format';
import Avatar from '../../components/Avatar';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';

export default function InfluencerPartnershipPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Feature 5: Leave Management Confirmation Modal
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const load = async () => {
    try {
      await refreshUser();
      const res = await apiFetch('/agency/invites');
      setInvites(res.invites || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRespond = async (id, action) => {
    setBusyId(id);
    try {
      const res = await apiFetch(`/agency/invites/${id}/respond`, {
        method: 'POST',
        body: { action },
      });
      showToast(res.message);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleLeaveManagement = async () => {
    setLeaving(true);
    try {
      const res = await apiFetch('/influencer/partnership/leave', { method: 'POST' });
      showToast(res.message);
      setLeaveModalOpen(false);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLeaving(false);
    }
  };

  const isManaged = isManagedUser(user) && Boolean(user.agency);
  const sampleGross = 3000000;
  const samplePreview = calculateAgencyFeePreview({
    agreedReward: sampleGross,
    isManaged,
    agencyFeeType: user.agencyFeeType,
    commissionPct: user.defaultCommissionPct,
    agencyFixedFee: user.agencyFixedFee,
  });
  const feeLabel = isManaged ? formatAgencyFeeLabel(user) : 'Mandiri · Komisi Agency 0%';

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#30272D]">Kemitraan Management</h1>
        <p className="text-sm text-[#695862]">
          Kelola status keanggotaan Independent atau Management secara fleksibel beserta transparansi pembagian komisi.
        </p>
      </div>

      {/* Current Partnership Status Card */}
      <div className="ch-card p-6 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#F7D6D0] text-[#30272D] flex items-center justify-center">
              <Handshake className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase text-[#695862]">Status Kreator Saat Ini</span>
              <h2 className="text-xl font-extrabold text-[#30272D]">
                {isManaged ? 'Influencer · Management' : 'Influencer · Independent'}
              </h2>
            </div>
          </div>
          <span className={`ch-badge ${isManaged ? 'ch-badge-active' : 'ch-badge-done'}`}>
            {feeLabel}
          </span>
        </div>

        {isManaged && user.agency ? (
          <div className="p-4 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] space-y-3">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <Avatar src={user.agency.avatarUrl} initials={user.agency.avatarInitials} name={user.agency.name} size="md" seed={user.agency.id} />
                <div>
                  <div className="text-xs font-bold text-[#695862]">Dikelola oleh Agency</div>
                  <Link to={`/agencies/${user.agency.id}`} className="font-extrabold text-[#30272D] hover:underline">
                    {user.agency.name}
                  </Link>
                  <div className="text-xs text-[#695862]">{user.agency.city} · {user.agency.category}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Link to={`/agencies/${user.agency.id}`} className="ch-btn ch-btn-secondary ch-btn-sm">
                  <Building2 className="w-3.5 h-3.5" />
                  Profil Agency
                </Link>
                <button
                  type="button"
                  onClick={() => setLeaveModalOpen(true)}
                  className="ch-btn ch-btn-danger ch-btn-sm"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar dari Management
                </button>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#4A4A4A] leading-relaxed">
            Anda saat ini bekerja secara mandiri sebagai <strong>Influencer Independent</strong>. Anda dapat langsung
            melamar semua campaign publik maupun tautan undangan privat, dan menerima 95% nilai reward (hanya potongan biaya transaksi platform 5%).
          </p>
        )}

        {/* Transparent Commission Simulation */}
        <div className="p-5 rounded-2xl bg-[#FFF9FA] border border-[#EFDBE0] space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase text-[#7A2E4D]">
            <Percent className="w-3.5 h-3.5" />
            Simulasi Transparansi Pencairan (Contoh Campaign {formatRupiah(sampleGross)})
          </div>
          <div className="space-y-1.5 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#695862]">Nilai Bruto Campaign</span>
              <span className="font-bold text-[#30272D]">{formatRupiah(sampleGross)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#695862]">Biaya Transaksi Platform (5%)</span>
              <span className="font-semibold text-[#9F1239]">- {formatRupiah(samplePreview.platformFeeAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#695862]">
                Potongan Agency Management ({isManaged ? formatAgencyFeeLabel(user) : '0%'})
              </span>
              <span className="font-semibold text-[#9F1239]">- {formatRupiah(samplePreview.agencyCommissionAmount)}</span>
            </div>
            <div className="pt-2 border-t border-[#EFDBE0] flex justify-between font-extrabold text-base text-[#30272D]">
              <span>Estimasi Bersih Diterima Anda</span>
              <span className="text-[#166534]">{formatRupiah(samplePreview.influencerNet)}</span>
            </div>
          </div>
          {samplePreview.feeCapped && (
            <div className="p-2.5 rounded-xl bg-[#FEF3C7] text-[11px] font-bold text-[#92400E]">
              Fee tetap agency melebihi nilai bersih campaign sehingga otomatis dibatasi agar hasil bersih tidak minus.
            </div>
          )}
          <div className="flex items-center gap-1.5 text-[11px] text-[#695862] pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#166534]" />
            Skema fee agency (Persentase % atau Nominal Tetap Rp) dihitung setelah biaya platform 5% dan diperbarui real-time.
          </div>
        </div>
      </div>

      {/* Incoming Agency Invites */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#30272D]">Undangan Bergabung dari Agency</h2>
        {loading ? (
          <div className="ch-card p-6 text-center text-sm text-[#695862]">Memuat undangan kemitraan...</div>
        ) : invites.length === 0 ? (
          <EmptyState
            icon={Handshake}
            title="Belum ada undangan management"
            description="Jika ada Agency yang mengundang Anda bergabung ke roster mereka, penawaran komisi akan tampil di sini."
          />
        ) : (
          <div className="space-y-3">
            {invites.map((inv, idx) => (
              <div
                key={inv.id}
                style={{ '--stagger-i': Math.min(idx, 5) }}
                className="ch-card ch-stagger p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5">
                  <Avatar src={inv.agency.avatarUrl} initials={inv.agency.avatarInitials} name={inv.agency.name} size="md" seed={inv.agency.id} />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link to={`/agencies/${inv.agency.id}`} className="font-extrabold text-[#30272D] hover:underline">
                        {inv.agency.name}
                      </Link>
                      <StatusBadge status={inv.status} />
                    </div>
                    <p className="text-xs text-[#695862] mt-0.5">
                      Penawaran Skema Fee Agency:{' '}
                      <strong className="text-[#7A2E4D]">{formatAgencyFeeLabel(inv)}</strong> · Dikirim{' '}
                      {formatDateID(inv.createdAt)}
                    </p>
                  </div>
                </div>
                {inv.status === 'PENDING' && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === inv.id}
                      onClick={() => handleRespond(inv.id, 'REJECT')}
                      className="ch-btn ch-btn-danger ch-btn-sm"
                    >
                      <X className="w-3.5 h-3.5" />
                      Tolak
                    </button>
                    <button
                      type="button"
                      disabled={busyId === inv.id}
                      onClick={() => handleRespond(inv.id, 'ACCEPT')}
                      className="ch-btn ch-btn-primary ch-btn-sm"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Terima & Gabung
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirmation Modal: Leave Management */}
      <Modal
        open={leaveModalOpen}
        onClose={() => setLeaveModalOpen(false)}
        title="Keluar dari Management?"
        subtitle={`Konfirmasi pemutusan keanggotaan dari ${user.agency?.name || 'Agency Management'}.`}
      >
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#FFE4E6] border border-[#FECDD3] text-xs text-[#9F1239] space-y-1.5 leading-relaxed">
            <div className="font-extrabold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Hal yang perlu diperhatikan:
            </div>
            <ul className="list-disc pl-5 space-y-1">
              <li>Status akun Anda akan langsung kembali menjadi <strong>Influencer Independent</strong> dan Anda dapat melamar campaign secara mandiri.</li>
              <li>Nama Anda akan dilepas dari roster aktif <strong>{user.agency?.name}</strong>, dan pihak Agency akan menerima notifikasi otomatis.</li>
              <li>Seluruh kolaborasi yang <strong>sudah berjalan atau selesai</strong> tetap mengikuti kesepakatan pembagian komisi sebelumnya.</li>
            </ul>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setLeaveModalOpen(false)} className="ch-btn ch-btn-secondary">
              Batal
            </button>
            <button
              type="button"
              disabled={leaving}
              onClick={handleLeaveManagement}
              className="ch-btn ch-btn-danger"
            >
              <LogOut className="w-4 h-4" />
              {leaving ? 'Memproses...' : 'Ya, Keluar dari Management'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
