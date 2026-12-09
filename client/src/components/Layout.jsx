import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Compass,
  BarChart3,
  User,
  Bell,
  LogOut,
  Wallet,
  Handshake,
  Percent,
  Settings,
  ChevronDown,
  Receipt,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { isInfluencerUser, isManagedUser } from '../lib/format';
import Avatar from './Avatar';
import CollabHubLogo from './CollabHubLogo';

function getDropdownRoleBadge(user) {
  if (!user) return '';
  if (user.role === 'BRAND') return 'Brand';
  if (user.role === 'AGENCY') return 'Agency';
  if (isInfluencerUser(user)) {
    return isManagedUser(user) ? 'Management' : 'Independent';
  }
  return user.role || '';
}

export default function Layout({ children }) {
  const { user, unreadCount, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  if (!user) return children;

  const isBrand = user.role === 'BRAND';
  const isAgency = user.role === 'AGENCY';

  // Streamlined 3 core nav items across Desktop Topbar and Mobile Bottom Nav
  const navItems = isBrand
    ? [
        { to: '/', label: 'Beranda', icon: Home, end: true },
        { to: '/brand/discover', label: 'Discover', icon: Compass },
        { to: '/brand/monitor', label: 'Monitor', icon: BarChart3 },
      ]
    : isAgency
    ? [
        { to: '/', label: 'Beranda', icon: Home, end: true },
        { to: '/agency/discover', label: 'Discover', icon: Compass },
        { to: '/agency/monitor', label: 'Monitor', icon: BarChart3 },
      ]
    : [
        { to: '/', label: 'Beranda', icon: Home, end: true },
        { to: '/influencer/discover', label: 'Discover', icon: Compass },
        { to: '/influencer/monitor', label: 'Monitor', icon: BarChart3 },
      ];

  // Role-specific Profile & Account dropdown links (Profil always first!)
  const accountLinks = isBrand
    ? [
        { to: '/brand/profile', label: 'Profil Perusahaan', icon: Building2 },
        { to: '/settings', label: 'Pengaturan Akun', icon: Settings },
      ]
    : isAgency
    ? [
        { to: '/agency/profile', label: 'Profil Agency', icon: Building2 },
        { to: '/agency/commission', label: 'Komisi & Keuangan', icon: Percent },
        { to: '/payout/history', label: 'Riwayat Pencairan', icon: Receipt },
        { to: '/settings', label: 'Pengaturan Akun', icon: Settings },
      ]
    : [
        { to: '/influencer/profile', label: 'Profil & Rate Card', icon: User },
        { to: '/influencer/partnership', label: 'Kemitraan Management', icon: Handshake },
        { to: '/influencer/wallet', label: 'Dompet & Penghasilan', icon: Wallet },
        { to: '/payout/history', label: 'Riwayat Pencairan', icon: Receipt },
        { to: '/settings', label: 'Pengaturan Akun', icon: Settings },
      ];

  const isProfileOrSettingsActive = [
    '/brand/profile',
    '/influencer/profile',
    '/agency/profile',
    '/settings',
  ].some((p) => location.pathname === p || location.pathname.startsWith(`${p}/`));

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    showToast('Anda telah keluar dari akun.', 'info');
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Translucent Topbar */}
      <header className="ch-topbar">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Left: Clickable Logo -> Home + 3-tab Desktop Primary Nav */}
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="shrink-0 flex items-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#30272D]/40"
              aria-label="Kembali ke Beranda CollabHub"
            >
              <CollabHubLogo size={36} showWordmark layout="horizontal" />
            </Link>

            <nav className="hidden md:flex items-center gap-1" aria-label="Navigasi Utama">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `px-4 py-2 rounded-full text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-all duration-150 active:scale-[0.98] ${
                      isActive
                        ? 'bg-[#30272D] text-white'
                        : 'text-[#695862] hover:bg-[#EFDBE0]/60 hover:text-[#30272D]'
                    }`
                  }
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Right: Notification Bell + Profile Photo / Avatar Dropdown (Desktop & Mobile) */}
          <div className="flex items-center gap-2">
            <Link
              to="/notifications"
              className="relative w-10 h-10 rounded-full bg-white border border-[#EFDBE0] flex items-center justify-center text-[#30272D] hover:border-[#3D2430]/35 hover:bg-[#FFFDFC] ch-icon-press"
              aria-label="Notifikasi"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex items-center justify-center">
                  <span className="absolute inset-0 rounded-full bg-[#7A2E4D] animate-soft-ping pointer-events-none" />
                  <span className="relative min-w-[20px] h-5 px-1 rounded-full bg-[#7A2E4D] text-white text-[11px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                </span>
              )}
            </Link>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Buka menu profil dan akun"
                className={`h-10 pl-1.5 pr-2 sm:pr-2.5 rounded-full bg-white border flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97] ${
                  isProfileOrSettingsActive
                    ? 'ring-2 ring-[#30272D]/40 border-[#30272D]'
                    : menuOpen
                    ? 'border-[#30272D]'
                    : 'border-[#EFDBE0] hover:border-[#3D2430]/35 hover:bg-[#FFFDFC]'
                }`}
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-7 h-7 rounded-full object-cover border border-[#EFDBE0] shrink-0"
                  />
                ) : (
                  <Avatar
                    initials={user.avatarInitials}
                    size="xs"
                    seed={user.id}
                    className="!rounded-full border border-[#EFDBE0]/80"
                  />
                )}
                <span className="hidden sm:inline text-xs font-bold text-[#30272D] max-w-[132px] truncate">
                  {user.name}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#695862] transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#EFDBE0] shadow-md py-2 z-50 animate-dropdown-in origin-top-right"
                >
                  {/* Mini Profile Header */}
                  <div className="px-4 py-3 border-b border-[#EFDBE0] flex items-center gap-3">
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        className="w-10 h-10 rounded-full object-cover border border-[#EFDBE0] shrink-0"
                      />
                    ) : (
                      <Avatar
                        initials={user.avatarInitials}
                        size="sm"
                        seed={user.id}
                        className="!rounded-full shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#30272D] truncate">{user.name}</div>
                      <div className="text-[11px] text-[#858585] truncate">@{user.username}</div>
                      <span className="mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F7D6D0] text-[#30272D] inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#7A2E4D]" />
                        {getDropdownRoleBadge(user)}
                      </span>
                    </div>
                  </div>

                  {/* Role-specific Links (Profil first!) */}
                  <div className="py-1.5">
                    {accountLinks.map((item) => {
                      const active = location.pathname === item.to;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className={`flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold transition-colors ${
                            active
                              ? 'bg-[#FAF0F2] text-[#7A2E4D] font-bold'
                              : 'text-[#30272D] hover:bg-[#FAF0F2]'
                          }`}
                        >
                          <item.icon className="w-4 h-4 text-[#7A2E4D] shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>

                  {/* Logout Action */}
                  <div className="pt-1.5 border-t border-[#EFDBE0]">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-bold text-[#9F1239] hover:bg-[#FFE4E6]/60 transition-colors"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Keluar</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 pt-7 pb-28 md:pb-12">{children}</main>

      {/* Mobile Bottom Navigation (3 columns: Beranda | Discover | Monitor) */}
      <nav className="ch-bottom-nav md:hidden" aria-label="Navigasi Mobile">
        <div className="grid grid-cols-3 gap-1.5 max-w-md mx-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1.5 px-2 rounded-2xl text-[11px] font-bold transition-all duration-150 active:scale-95 ${
                  isActive ? 'bg-[#F7D6D0] text-[#30272D]' : 'text-[#858585] hover:text-[#30272D]'
                }`
              }
            >
              <item.icon className="w-5 h-5 mb-0.5" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
