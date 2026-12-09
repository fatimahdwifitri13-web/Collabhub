import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ArrowRight } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTimeID } from '../../lib/format';
import EmptyState from '../../components/EmptyState';

export default function NotificationsPage() {
  const { setUnreadCount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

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
    if (notif.targetRoute) {
      navigate(notif.targetRoute);
    }
  };

  const unreadTotal = notifications.filter((n) => !n.isRead).length;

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
          {notifications.map((n, idx) => (
            <button
              key={n.id}
              type="button"
              onClick={() => handleOpenNotif(n)}
              style={{ '--stagger-i': Math.min(idx, 5) }}
              className={`group w-full text-left ch-card ch-card-interactive ch-stagger p-5 flex items-start justify-between gap-4 active:scale-[0.99] ${
                !n.isRead ? 'border-[#E2B4BD] bg-[#FFFDFD]' : 'opacity-85'
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    !n.isRead ? 'bg-[#F7D6D0] text-[#30272D]' : 'bg-[#FAF0F2] text-[#858585]'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-[#30272D]">{n.title}</h3>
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
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
