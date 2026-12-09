import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ArrowRight, Link2, Copy, Check, Lock } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTimeID } from '../../lib/format';
import EmptyState from '../../components/EmptyState';

export default function NotificationsPage() {
  const { user, setUnreadCount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  const load = async () => {
    try {
      const res = await apiFetch('/notifications');
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleMarkAllRead = async () => {
    try {
      const res = await apiFetch('/notifications/read-all', { method: 'PUT' });
      showToast(res.message);
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleOpenNotif = async (notif) => {
    if (!notif.isRead) {
      try {
        await apiFetch(`/notifications/${notif.id}/read`, { method: 'PUT' });
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }
    const destination = notif.link || notif.actionUrl || notif.targetRoute;
    if (destination) {
      navigate(destination);
    }
  };

  const handleCopyInviteLink = (e, notif, inviteToken) => {
    e.stopPropagation();
    const url = `${window.location.origin}/campaigns/invite/${inviteToken}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(notif.id);
    showToast('Tautan campaign private berhasil disalin!');
    setTimeout(() => setCopiedId((curr) => (curr === notif.id ? null : curr)), 1600);
  };

  const unreadTotal = notifications.filter((n) => !n.isRead).length;
  const isAgency = user?.role === 'AGENCY';

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-[#30272D]">Notifikasi</h1>
          <p className="text-sm text-[#695862]">
            Pembaruan undangan, pengajuan, review konten, revisi, dan pencairan reward.
          </p>
        </div>
        {unreadTotal > 0 && (
          <button type="button" onClick={handleMarkAllRead} className="ch-btn ch-btn-secondary ch-btn-sm">
            <CheckCheck className="w-4 h-4" />
            Tandai Semua Dibaca ({unreadTotal})
          </button>
        )}
      </div>

      {loading ? (
        <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat notifikasi...</div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Belum ada notifikasi"
          description="Semua aktivitas terbaru terkait campaign, revisi konten, dan pencairan reward akan muncul di sini."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n, idx) => {
            const dest = n.link || n.actionUrl || n.targetRoute || '';
            const inviteMatch = dest.match(/\/campaigns\/invite\/([^?&]+)/);
            const inviteToken = n.meta?.inviteToken || (inviteMatch ? inviteMatch[1] : null);
            const isPrivateAgencyReq = isAgency && Boolean(inviteToken);
            const fullInviteUrl = inviteToken ? `${window.location.origin}/campaigns/invite/${inviteToken}` : '';

            return (
              <div
                key={n.id}
                role="button"
                tabIndex={0}
                onClick={() => handleOpenNotif(n)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenNotif(n);
                  }
                }}
                style={{ '--stagger-i': Math.min(idx, 5) }}
                className={`group w-full text-left ch-card ch-card-interactive ch-stagger p-5 cursor-pointer space-y-3 ${
                  !n.isRead ? 'border-[#E2B4BD] bg-[#FFFDFD]' : 'opacity-90'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        !n.isRead ? 'bg-[#F7D6D0] text-[#30272D]' : 'bg-[#FAF0F2] text-[#858585]'
                      }`}
                    >
                      {isPrivateAgencyReq ? <Lock className="w-4 h-4 text-[#7A2E4D]" /> : <Bell className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-sm text-[#30272D]">{n.title}</h3>
                        {isPrivateAgencyReq && (
                          <span className="ch-badge ch-badge-active text-[10px]">Campaign Private</span>
                        )}
                        {!n.isRead && (
                          <span className="relative flex w-2 h-2 shrink-0">
                            <span className="absolute inset-0 rounded-full bg-[#7A2E4D] animate-soft-ping" />
                            <span className="relative w-2 h-2 rounded-full bg-[#7A2E4D]" />
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#4A4A4A] mt-1 leading-relaxed">{n.message}</p>
                      <span className="text-[11px] font-semibold text-[#858585] mt-2 block">
                        {formatDateTimeID(n.createdAt)}
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#858585] shrink-0 mt-1 transition-transform duration-150 group-hover:translate-x-1" />
                </div>

                {/* Direct Private Campaign Link Box + Actions for Agency */}
                {isPrivateAgencyReq && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="ml-0 sm:ml-[54px] p-3 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#5D4C56] min-w-0 flex-1 truncate">
                        <Link2 className="w-3.5 h-3.5 text-[#7A2E4D] shrink-0" />
                        <span className="truncate">{fullInviteUrl}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleCopyInviteLink(e, n, inviteToken)}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 border transition-colors shrink-0 ${
                          copiedId === n.id
                            ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]'
                            : 'bg-white text-[#30272D] border-[#EFDBE0] hover:border-[#3D2430]/40'
                        }`}
                      >
                        {copiedId === n.id ? (
                          <>
                            <Check className="w-3 h-3" />
                            Tersalin
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Salin Link
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleOpenNotif(n)}
                        className="ch-btn ch-btn-primary ch-btn-sm text-xs"
                      >
                        Buka &amp; Rekomendasikan Talent
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
