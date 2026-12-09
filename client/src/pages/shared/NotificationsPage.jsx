import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  ArrowRight,
  Link2,
  Copy,
  Check,
  Lock,
  Film,
  AlertTriangle,
  Target,
  Wallet,
  UserPlus,
  Briefcase,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTimeID, formatRelativeTimeID } from '../../lib/format';
import EmptyState from '../../components/EmptyState';

function getNotificationIcon(type, isPrivateAgencyReq) {
  if (isPrivateAgencyReq) return Lock;
  switch (type) {
    case 'INVITE':
    case 'AGENCY_INVITE':
    case 'AGENCY_LEAVE':
      return UserPlus;
    case 'APPLICATION':
    case 'COLLAB_STATUS':
      return Briefcase;
    case 'CONTENT_SUBMITTED':
      return Film;
    case 'REVISION':
    case 'TARGET_REJECTED':
      return AlertTriangle;
    case 'AWAITING_TARGET':
    case 'TARGET_PROOF':
      return Target;
    case 'REWARD_READY':
    case 'PAYOUT':
    case 'COMMISSION':
      return Wallet;
    case 'COORDINATION':
      return Sparkles;
    default:
      return Bell;
  }
}

export default function NotificationsPage() {
  const { user, setUnreadCount, markNotificationRead, markAllNotificationsRead } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL'); // ALL | UNREAD | READ
  const [copiedId, setCopiedId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const load = async () => {
    try {
      const res = await apiFetch('/notifications');
      const list = res.notifications || [];
      setNotifications(list);
      setUnreadCount(typeof res.unreadCount === 'number' ? res.unreadCount : list.filter((n) => !n.isRead).length);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Optimistic single-item mark-as-read (0ms UI + bell update + non-blocking keepalive PUT)
  const markOneReadOptimistic = (notif) => {
    if (!notif || notif.isRead) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
    );
    markNotificationRead(notif.id, { wasUnread: true });
  };

  const handleMarkAllRead = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    // Optimistic update immediately
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      const res = await markAllNotificationsRead();
      showToast(res.message || 'Semua notifikasi ditandai sudah dibaca.');
    } catch (err) {
      showToast(err.message, 'error');
      await load();
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpenNotif = (notif) => {
    markOneReadOptimistic(notif);
    const destination = notif.link || notif.actionUrl || notif.targetRoute;
    if (destination) {
      navigate(destination);
    }
  };

  const handleQuickMarkRead = (e, notif) => {
    e.stopPropagation();
    markOneReadOptimistic(notif);
  };

  const handleCopyInviteLink = (e, notif, inviteToken) => {
    e.stopPropagation();
    markOneReadOptimistic(notif);
    const url = `${window.location.origin}/campaigns/invite/${inviteToken}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(notif.id);
    showToast('Tautan campaign private berhasil disalin!');
    setTimeout(() => setCopiedId((curr) => (curr === notif.id ? null : curr)), 1500);
  };

  const unreadTotal = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications]);
  const readTotal = notifications.length - unreadTotal;

  const filteredNotifications = useMemo(() => {
    if (filter === 'UNREAD') return notifications.filter((n) => !n.isRead);
    if (filter === 'READ') return notifications.filter((n) => n.isRead);
    return notifications;
  }, [notifications, filter]);

  const isAgency = user?.role === 'AGENCY';

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header Row */}
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-[#30272D]">Notifikasi</h1>
          <p className="text-sm text-[#695862]">
            Pembaruan undangan, pengajuan, review konten, revisi, target KPI, dan pencairan.
          </p>
        </div>
        {unreadTotal > 0 && (
          <button
            type="button"
            disabled={markingAll}
            onClick={handleMarkAllRead}
            className="ch-btn ch-btn-secondary ch-btn-sm shrink-0"
          >
            <CheckCheck className="w-4 h-4" />
            Tandai Semua Dibaca ({unreadTotal})
          </button>
        )}
      </div>

      {/* Filter Tinted Pill Rail: Semua | Belum Dibaca | Sudah Dibaca */}
      {!loading && notifications.length > 0 && (
        <div className="p-1.5 rounded-2xl bg-[#EFDBE0]/75 border border-[#E2B4BD]/60 inline-flex gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          {[
            { key: 'ALL', label: `Semua (${notifications.length})` },
            { key: 'UNREAD', label: `Belum Dibaca (${unreadTotal})` },
            { key: 'READ', label: `Sudah Dibaca (${readTotal})` },
          ].map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setFilter(pill.key)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all duration-150 active:scale-[0.98] tabular-nums ${
                filter === pill.key
                  ? 'bg-[#30272D] text-white'
                  : 'text-[#5D4C56] hover:bg-white/60 hover:text-[#30272D]'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat notifikasi...</div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Belum ada notifikasi"
          description="Semua aktivitas terbaru terkait campaign, revisi konten, dan pencairan reward akan muncul di sini."
        />
      ) : filteredNotifications.length === 0 ? (
        <div key={filter} className="animate-fade-up">
          <EmptyState
            icon={CheckCheck}
            title={filter === 'UNREAD' ? 'Semua notifikasi sudah dibaca!' : 'Belum ada notifikasi yang dibaca'}
            description={
              filter === 'UNREAD'
                ? 'Tidak ada pemberitahuan baru yang menunggu perhatian Anda saat ini.'
                : 'Notifikasi yang telah Anda buka atau tandai dibaca akan tampil di kategori ini.'
            }
            action={
              <button
                type="button"
                onClick={() => setFilter('ALL')}
                className="ch-btn ch-btn-secondary ch-btn-sm"
              >
                Lihat Semua Notifikasi
              </button>
            }
          />
        </div>
      ) : (
        <div key={filter} className="space-y-3 animate-fade-up">
          {filteredNotifications.map((n, idx) => {
            const isUnread = !n.isRead;
            const dest = n.link || n.actionUrl || n.targetRoute || '';
            const inviteMatch = dest.match(/\/campaigns\/invite\/([^?&]+)/);
            const inviteToken = n.meta?.inviteToken || (inviteMatch ? inviteMatch[1] : null);
            const isPrivateAgencyReq = isAgency && Boolean(inviteToken);
            const fullInviteUrl = inviteToken ? `${window.location.origin}/campaigns/invite/${inviteToken}` : '';
            const Icon = getNotificationIcon(n.type, isPrivateAgencyReq);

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
                className={`group w-full text-left rounded-3xl border p-4 sm:p-5 cursor-pointer transition-colors duration-150 ch-stagger space-y-3 ${
                  isUnread
                    ? 'bg-white border-[#E2B4BD] hover:border-[#30272D]/35 hover:bg-[#FFFDFC]'
                    : 'bg-white/60 border-[#EFDBE0] hover:border-[#30272D]/25 hover:bg-white/85'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  {/* Left Icon + Center Content */}
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                        isUnread
                          ? 'bg-[#F7D6D0]/70 text-[#30272D]'
                          : 'bg-[#FAF0F2] text-[#8C7680]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3
                          className={`text-sm leading-snug ${
                            isUnread ? 'font-semibold text-[#30272D]' : 'font-medium text-[#5E4A53]'
                          }`}
                        >
                          {n.title}
                        </h3>
                        {isPrivateAgencyReq && (
                          <span className="ch-badge ch-badge-active text-[10px]">Campaign Private</span>
                        )}
                      </div>

                      <p
                        className={`text-sm mt-1 leading-relaxed ${
                          isUnread ? 'text-[#5E4A53]' : 'text-[#695862]'
                        }`}
                      >
                        {n.message}
                      </p>

                      <span
                        title={formatDateTimeID(n.createdAt)}
                        className="text-xs text-[#8C7680] mt-2 inline-block tabular-nums"
                      >
                        {formatRelativeTimeID(n.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Top-Right Status Dot + Quick Mark Read Button */}
                  <div className="flex items-center gap-2 shrink-0 pt-0.5">
                    {isUnread ? (
                      <>
                        <span className="relative flex w-2 h-2 shrink-0" title="Belum dibaca">
                          <span className="absolute inset-0 rounded-full bg-[#7A2E4D] animate-soft-ping" />
                          <span className="relative w-2 h-2 rounded-full bg-[#7A2E4D]" />
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleQuickMarkRead(e, n)}
                          title="Tandai sudah dibaca"
                          aria-label="Tandai sudah dibaca"
                          className="w-7 h-7 rounded-full border border-[#EFDBE0] bg-white text-[#695862] hover:border-[#30272D]/40 hover:text-[#30272D] hover:bg-[#FAF0F2] flex items-center justify-center transition-all duration-150 active:scale-[0.93]"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <ArrowRight className="w-4 h-4 text-[#8C7680] transition-transform duration-150 group-hover:translate-x-1" />
                    )}
                  </div>
                </div>

                {/* Compact Private Campaign Link Bar + Primary Action for Agency */}
                {isPrivateAgencyReq && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="sm:ml-[54px] space-y-2.5 pt-0.5"
                  >
                    <div className="bg-[#FAF0F2] border border-[#EFDBE0] rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#5E4A53] min-w-0 flex-1">
                        <Link2 className="w-3.5 h-3.5 text-[#7A2E4D] shrink-0" />
                        <span className="truncate">{fullInviteUrl}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleCopyInviteLink(e, n, inviteToken)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border transition-all duration-150 active:scale-[0.96] shrink-0 ${
                          copiedId === n.id
                            ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]'
                            : 'bg-white text-[#30272D] border-[#EFDBE0] hover:border-[#30272D]/40'
                        }`}
                      >
                        {copiedId === n.id ? (
                          <span key="copied" className="inline-flex items-center gap-1 animate-pop-in">
                            <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3" aria-hidden="true">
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
                            <Copy className="w-3 h-3" />
                            Salin Link
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenNotif(n);
                        }}
                        className="group/btn bg-[#30272D] text-white rounded-full px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#4A3844] transition-all duration-150 active:scale-[0.98]"
                      >
                        Buka &amp; Rekomendasikan Talent
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover/btn:translate-x-0.5" />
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
