import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ChevronDown,
  RotateCcw,
  ArrowRight,
  Building2,
  UserCheck,
  Briefcase,
  Link2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import CollabHubLogo from '../../components/CollabHubLogo';

const DEMO_ACCOUNTS = [
  { label: 'GlowSkin Indonesia', email: 'brand@glowskin.id', pass: 'brand123', role: 'Brand', sub: 'Beauty & Skincare', icon: Building2 },
  { label: 'Kopi Nusantara', email: 'marketing@kopinusantara.co.id', pass: 'brand123', role: 'Brand', sub: 'Food & Beverage', icon: Building2 },
  { label: 'Stellar Creator Management', email: 'admin@stellarmgmt.id', pass: 'agency123', role: 'Agency', sub: 'Talent Management', icon: Briefcase },
  { label: 'Nadia Putri', email: 'nadia@creator.id', pass: 'creator123', role: 'Influencer', sub: 'Independent', icon: UserCheck },
  { label: 'Dimas Kuliner', email: 'dimas@creator.id', pass: 'creator123', role: 'Influencer', sub: 'Independent', icon: UserCheck },
  { label: 'Rizky Pratama', email: 'rizky@talent.id', pass: 'creator123', role: 'Influencer', sub: 'Management · Stellar', icon: UserCheck },
  { label: 'Salsa Beauty', email: 'salsa@talent.id', pass: 'creator123', role: 'Influencer', sub: 'Management · Stellar', icon: UserCheck },
  { label: 'Bima Fitness', email: 'bima@talent.id', pass: 'creator123', role: 'Influencer', sub: 'Management · Stellar', icon: UserCheck },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const redirectPath = searchParams.get('redirect') || '';
  const isPrivateInviteRedirect = redirectPath.startsWith('/campaigns/invite/');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(email, password);
      showToast(res.message || 'Berhasil masuk ke CollabHub!');
      navigate(redirectPath || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFillDemo = (acc) => {
    setEmail(acc.email);
    setPassword(acc.pass);
    setError('');
    showToast(`Kredensial ${acc.label} diisi ke formulir. Klik "Masuk Sekarang" untuk autentikasi.`, 'info');
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await apiFetch('/dev/reset-demo', {
        method: 'POST',
        body: { confirm: 'RESET_COLLABHUB_DEMO' },
      });
      showToast(res.message || 'Data demo berhasil direset!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setResetting(false);
    }
  };

  const registerHref = redirectPath ? `/register?redirect=${encodeURIComponent(redirectPath)}` : '/register';

  return (
    <div className="min-h-screen flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <CollabHubLogo size={56} showWordmark={false} />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#30272D]">Masuk ke CollabHub</h1>
          <p className="text-sm text-[#695862]">
            Platform manajemen campaign yang menghubungkan Brand, Influencer, dan Agency dalam satu ekosistem.
          </p>
        </div>

        {/* Gentle Private Invite Redirect Banner */}
        {isPrivateInviteRedirect && (
          <div className="ch-panel-peach p-4 flex items-start gap-3 animate-fade-up">
            <div className="w-9 h-9 rounded-xl bg-[#30272D] text-[#F7D6D0] flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-[#30272D]">Undangan Campaign</div>
              <p className="text-xs text-[#4A4A4A] mt-0.5 leading-relaxed">
                Masuk atau daftar akun CollabHub Anda terlebih dahulu untuk membuka brief dan mengajukan kerja sama pada campaign ini.
              </p>
            </div>
          </div>
        )}

        {/* Real Login Form Card */}
        <div className="ch-card p-6 sm:p-7">
          {error && (
            <div className="mb-4 px-4 py-3 rounded-2xl bg-[#FFE4E6] text-[#9F1239] text-sm font-semibold border border-[#FECDD3] animate-fade-up">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#695862] mb-1.5 uppercase tracking-wide">
                Email Akun
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#858585] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.id"
                  className="ch-input pl-11"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-[#695862] uppercase tracking-wide">
                  Kata Sandi
                </label>
                <Link to="/reset-password" className="text-xs font-bold text-[#7A2E4D] hover:underline">
                  Lupa kata sandi?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#858585] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="ch-input pl-11 pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#858585] hover:text-[#30272D] ch-icon-press rounded-full p-1"
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="group ch-btn ch-btn-primary w-full py-3.5 text-sm"
            >
              {submitting ? 'Memverifikasi akun...' : 'Masuk Sekarang'}
              {!submitting && (
                <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
              )}
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-[#EFDBE0] text-center text-sm text-[#695862]">
            Belum punya akun CollabHub?{' '}
            <Link to={registerHref} className="font-bold text-[#30272D] underline decoration-[#E2B4BD] underline-offset-4">
              Daftar Akun Baru
            </Link>
          </div>
        </div>

        {/* Collapsible Demo Accounts Helper Card */}
        <div className="ch-card p-5">
          <button
            type="button"
            onClick={() => setShowDemo((v) => !v)}
            aria-expanded={showDemo}
            className="w-full flex items-center justify-between text-left"
          >
            <div>
              <span className="text-sm font-extrabold text-[#30272D] block">Coba Akun Demo (8 Akun)</span>
              <span className="text-xs text-[#695862]">
                Klik untuk memilih akun uji atau mereset data demo
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#695862] transition-transform duration-200 ${showDemo ? 'rotate-180' : ''}`}
            />
          </button>

          <div className="ch-accordion" data-open={showDemo ? 'true' : 'false'}>
            <div className="ch-accordion-inner">
              <div className="pt-4 space-y-2">
                <div className="grid grid-cols-1 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => {
                    const Icon = acc.icon;
                    return (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => handleFillDemo(acc)}
                        className="w-full text-left px-3.5 py-2.5 rounded-2xl border border-[#EFDBE0] bg-[#FFF9FA] hover:bg-[#F7D6D0]/50 hover:border-[#3D2430]/35 transition-all duration-150 active:scale-[0.98] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-[#EFDBE0] text-[#30272D] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#30272D] truncate">{acc.label}</div>
                            <div className="text-[11px] text-[#695862] truncate">
                              {acc.email} · <span className="font-mono">{acc.pass}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="ch-badge ch-badge-neutral text-[10px]">{acc.role}</span>
                          <div className="text-[10px] font-semibold text-[#695862] mt-0.5">{acc.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 mt-3 border-t border-[#EFDBE0] flex items-center justify-between gap-3">
                  <span className="text-xs text-[#695862]">Ingin kembalikan seluruh data uji awal?</span>
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    disabled={resetting}
                    className="ch-btn ch-btn-secondary ch-btn-sm shrink-0"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
                    {resetting ? 'Mereset...' : 'Reset Data Demo'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
