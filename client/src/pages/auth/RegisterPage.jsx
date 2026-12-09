import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  UserCheck,
  Briefcase,
  ArrowLeft,
  ArrowRight,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  MapPin,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch, setStoredToken } from '../../lib/api';
import { CATEGORIES } from '../../lib/format';
import CollabHubLogo from '../../components/CollabHubLogo';
import AvatarUploader from '../../components/AvatarUploader';

const STEPS = [
  { num: 1, label: 'Akses' },
  { num: 2, label: 'Identitas' },
  { num: 3, label: 'Peran' },
  { num: 4, label: 'Fokus' },
];

// Feature 5: Unified 3 core roles (Influencer starts as Independent and can join/leave Management anytime)
const ROLE_OPTIONS = [
  {
    value: 'BRAND',
    title: 'Brand / Perusahaan',
    desc: 'Buat campaign Public & Private, cari kreator, review konten & konfirmasi target KPI.',
    icon: Building2,
  },
  {
    value: 'INFLUENCER',
    title: 'Influencer',
    desc: 'Mulai sebagai kreator Independent, lamar campaign, kelola rate card, atau bergabung ke Agency kapan saja.',
    icon: UserCheck,
  },
  {
    value: 'AGENCY',
    title: 'Agency / Management',
    desc: 'Kelola roster talent, rekomendasikan ke Brand, dan pantau pembagian komisi secara transparan.',
    icon: Briefcase,
  },
];

function AnimatedCheckSvg({ className = 'w-3.5 h-3.5', strokeWidth = 3 }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 13l4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-check-draw"
      />
    </svg>
  );
}

function EncouragementPill({ text }) {
  return (
    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F7D6D0]/70 border border-[#F0C2BA] text-xs font-bold text-[#30272D] mb-4 animate-pop-in-delayed">
      <span className="w-4 h-4 rounded-full bg-[#30272D] text-[#F7D6D0] flex items-center justify-center shrink-0">
        <AnimatedCheckSvg className="w-2.5 h-2.5" strokeWidth={3.2} />
      </span>
      <span>{text}</span>
    </div>
  );
}

export default function RegisterPage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '';

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState('forward');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [city, setCity] = useState('Jakarta');
  const [role, setRole] = useState('INFLUENCER');
  const [category, setCategory] = useState(CATEGORIES[0]);

  const [fieldErrors, setFieldErrors] = useState({});
  const [shakeFields, setShakeFields] = useState({});
  const [shakeSeq, setShakeSeq] = useState(0);
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [welcomeReady, setWelcomeReady] = useState(false);

  const triggerShake = (errorsObj) => {
    setFieldErrors(errorsObj);
    const nextShakes = {};
    Object.keys(errorsObj).forEach((k) => {
      nextShakes[k] = true;
    });
    setShakeFields(nextShakes);
    setShakeSeq((n) => n + 1);
  };

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (shakeFields[field]) {
      setShakeFields((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const goForward = () => {
    setServerError('');
    if (step === 1) {
      const errs = {};
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        errs.email = 'Masukkan alamat email aktif yang valid.';
      }
      if (!password || password.length < 6) {
        errs.password = 'Kata sandi minimal 6 karakter.';
      }
      if (Object.keys(errs).length > 0) {
        triggerShake(errs);
        return;
      }
    } else if (step === 2) {
      const errs = {};
      if (!name.trim() || name.trim().length < 2) {
        errs.name = 'Nama tampilan minimal 2 karakter.';
      }
      if (Object.keys(errs).length > 0) {
        triggerShake(errs);
        return;
      }
    }

    setFieldErrors({});
    setShakeFields({});
    setDirection('forward');
    setStep((s) => Math.min(4, s + 1));
  };

  const goBackward = () => {
    setServerError('');
    setFieldErrors({});
    setShakeFields({});
    setDirection('backward');
    setStep((s) => Math.max(1, s - 1));
  };

  const completeRegistration = async ({ skipOptional = false } = {}) => {
    setServerError('');
    setSubmitting(true);
    try {
      const payload = {
        role,
        name: name.trim(),
        email: email.trim(),
        password,
        ...(username.trim() ? { username: username.trim().replace(/^@+/, '') } : {}),
        ...(avatarUrl ? { avatarUrl } : {}),
        category: skipOptional ? CATEGORIES[0] : category,
        city: city.trim() || 'Jakarta',
      };
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: payload,
      });
      setStoredToken(data.token);
      setWelcomeReady(true);

      setTimeout(async () => {
        const refreshed = await refreshUser();
        if (refreshed) {
          showToast(data.message || 'Akun berhasil dibuat! Selamat datang di CollabHub.');
          navigate(redirectPath || '/', { replace: true });
        } else {
          setWelcomeReady(false);
          setSubmitting(false);
          setServerError('Sesi gagal dimuat setelah pendaftaran. Silakan masuk melalui halaman Login.');
        }
      }, 650);
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (step < 4) goForward();
    else completeRegistration({ skipOptional: false });
  };

  const progressPct = (step / STEPS.length) * 100;
  const stepAnimClass = direction === 'forward' ? 'animate-step-forward' : 'animate-step-backward';
  const loginHref = redirectPath ? `/login?redirect=${encodeURIComponent(redirectPath)}` : '/login';

  return (
    <div className="min-h-screen flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <Link to={loginHref} className="group ch-btn ch-btn-secondary ch-btn-sm">
            <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
            Kembali Masuk
          </Link>
          <CollabHubLogo size={32} showWordmark layout="horizontal" />
        </div>

        <div className="ch-card p-6 sm:p-8 overflow-hidden">
          {welcomeReady ? (
            <div className="py-10 text-center flex flex-col items-center justify-center animate-pop-in">
              <div className="relative w-20 h-20 flex items-center justify-center mb-5">
                <span className="absolute inset-0 rounded-full bg-[#F7D6D0] animate-welcome-ring" />
                <div className="relative w-16 h-16 rounded-full bg-[#30272D] text-[#F7D6D0] flex items-center justify-center shadow-lg">
                  <AnimatedCheckSvg className="w-8 h-8" strokeWidth={2.8} />
                </div>
              </div>
              <h2 className="text-xl font-extrabold text-[#30272D]">Akun siap!</h2>
              <p className="text-sm text-[#695862] mt-1.5">
                {redirectPath ? 'Membuka undangan campaign...' : 'Mengarahkan ke Beranda...'}
              </p>
            </div>
          ) : (
            <>
              <div className="mb-6 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-[#30272D]">
                    Langkah {step} dari {STEPS.length}
                  </span>
                  <span className="font-semibold text-[#695862]">{STEPS[step - 1].label}</span>
                </div>

                <div className="w-full h-2 rounded-full bg-[#F4E4E7] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#C98696] to-[#7A2E4D] transition-[width] duration-[400ms] ease-out"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-4 gap-2 pt-0.5">
                  {STEPS.map((s) => {
                    const completed = step > s.num;
                    const current = step === s.num;
                    return (
                      <div key={s.num} className="flex items-center gap-1.5">
                        <span
                          key={completed ? `done-${s.num}` : `dot-${s.num}`}
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold transition-colors duration-200 shrink-0 ${
                            completed
                              ? 'bg-[#30272D] text-[#F7D6D0] animate-badge-pop'
                              : current
                              ? 'bg-[#F7D6D0] text-[#30272D] ring-2 ring-[#E2B4BD]'
                              : 'bg-[#FAF0F2] text-[#858585]'
                          }`}
                        >
                          {completed ? <AnimatedCheckSvg className="w-3 h-3" strokeWidth={3.2} /> : s.num}
                        </span>
                        <span
                          className={`text-[11px] font-bold truncate ${
                            current || completed ? 'text-[#30272D]' : 'text-[#858585]'
                          }`}
                        >
                          {s.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {serverError && (
                <div className="mb-4 px-4 py-3 rounded-2xl bg-[#FFE4E6] text-[#9F1239] text-sm font-semibold border border-[#FECDD3] animate-fade-up">
                  {serverError}
                </div>
              )}

              <form onSubmit={handleFormSubmit} noValidate>
                <div key={step} className={stepAnimClass}>
                  {step === 1 && (
                    <div className="space-y-4">
                      <div>
                        <h1 className="text-2xl font-extrabold text-[#30272D]">Buat Akses Akun</h1>
                        <p className="text-sm text-[#695862] mt-1">
                          Mulai dengan email aktif dan kata sandi aman untuk akun CollabHub kamu.
                        </p>
                      </div>

                      <div
                        key={`email-${shakeFields.email ? shakeSeq : 0}`}
                        className={shakeFields.email ? 'animate-shake' : ''}
                      >
                        <label className="block text-xs font-bold text-[#695862] uppercase tracking-wide mb-1.5">
                          Email Aktif
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-[#858585] absolute left-4 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              clearFieldError('email');
                            }}
                            placeholder="nama@domain.id"
                            className={`ch-input pl-11 ${
                              fieldErrors.email ? '!border-[#9F1239] focus:!shadow-[0_0_0_4px_rgba(254,205,211,0.5)]' : ''
                            }`}
                          />
                        </div>
                        {fieldErrors.email && (
                          <p className="text-xs font-semibold text-[#9F1239] mt-1.5 animate-fade-up">
                            {fieldErrors.email}
                          </p>
                        )}
                      </div>

                      <div
                        key={`pass-${shakeFields.password ? shakeSeq : 0}`}
                        className={shakeFields.password ? 'animate-shake' : ''}
                      >
                        <label className="block text-xs font-bold text-[#695862] uppercase tracking-wide mb-1.5">
                          Kata Sandi (Min. 6 Karakter)
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-[#858585] absolute left-4 top-1/2 -translate-y-1/2" />
                          <input
                            type={showPass ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => {
                              setPassword(e.target.value);
                              clearFieldError('password');
                            }}
                            placeholder="Buat kata sandi minimal 6 karakter"
                            className={`ch-input pl-11 pr-11 ${
                              fieldErrors.password
                                ? '!border-[#9F1239] focus:!shadow-[0_0_0_4px_rgba(254,205,211,0.5)]'
                                : ''
                            }`}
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
                        {fieldErrors.password && (
                          <p className="text-xs font-semibold text-[#9F1239] mt-1.5 animate-fade-up">
                            {fieldErrors.password}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-4">
                      <EncouragementPill text="Keren! Akses akunmu sudah siap." />
                      <div>
                        <h1 className="text-2xl font-extrabold text-[#30272D]">Kenalan Singkat Yuk</h1>
                        <p className="text-sm text-[#695862] mt-1">
                          Tulis nama yang ingin ditampilkan pada profil Brand, Influencer, atau Agency kamu.
                        </p>
                      </div>

                      <AvatarUploader
                        compact
                        label="Foto Profil (Opsional)"
                        value={avatarUrl}
                        name={name || 'CH'}
                        seed={name.length}
                        onChange={setAvatarUrl}
                        onRemove={() => setAvatarUrl(null)}
                      />

                      <div
                        key={`name-${shakeFields.name ? shakeSeq : 0}`}
                        className={shakeFields.name ? 'animate-shake' : ''}
                      >
                        <label className="block text-xs font-bold text-[#695862] uppercase tracking-wide mb-1.5">
                          Nama Tampilan / Brand / Agency
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#858585] absolute left-4 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={name}
                            onChange={(e) => {
                              setName(e.target.value);
                              clearFieldError('name');
                            }}
                            placeholder="Contoh: Alya Fahira atau Nusantara Skincare"
                            className={`ch-input pl-11 ${
                              fieldErrors.name ? '!border-[#9F1239] focus:!shadow-[0_0_0_4px_rgba(254,205,211,0.5)]' : ''
                            }`}
                          />
                        </div>
                        {fieldErrors.name && (
                          <p className="text-xs font-semibold text-[#9F1239] mt-1.5 animate-fade-up">
                            {fieldErrors.name}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#695862] uppercase tracking-wide mb-1.5">
                          Username (Opsional — otomatis dibuat jika dikosongkan)
                        </label>
                        <div className="relative">
                          <span className="text-sm font-bold text-[#858585] absolute left-4 top-1/2 -translate-y-1/2">@</span>
                          <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value.replace(/^@+/, ''))}
                            placeholder="contoh: alyafahira atau stellarmgmt"
                            className="ch-input pl-9"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#695862] uppercase tracking-wide mb-1.5">
                          Kota Domisili (Opsional)
                        </label>
                        <div className="relative">
                          <MapPin className="w-4 h-4 text-[#858585] absolute left-4 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="Jakarta, Palembang, Bandung..."
                            className="ch-input pl-11"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-4">
                      <EncouragementPill text="Mantap! Profil dasarmu sudah tercatat." />
                      <div>
                        <h1 className="text-2xl font-extrabold text-[#30272D]">Pilih Peranmu di CollabHub</h1>
                        <p className="text-sm text-[#695862] mt-1">
                          Dashboard dan fitur akan disesuaikan otomatis dengan peran yang kamu pilih.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 pt-1">
                        {ROLE_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const active = role === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setRole(opt.value)}
                              className={`relative text-left p-4 rounded-2xl border transition-all duration-200 active:scale-[0.98] ${
                                active
                                  ? 'border-[#30272D] bg-[#F7D6D0]/55'
                                  : 'border-[#EFDBE0] bg-white hover:border-[#3D2430]/35 hover:bg-[#FFFDFC]'
                              }`}
                            >
                              {active && (
                                <span
                                  key={`check-${opt.value}`}
                                  className="absolute top-3.5 right-3.5 w-6 h-6 rounded-full bg-[#30272D] text-[#F7D6D0] flex items-center justify-center animate-badge-pop"
                                >
                                  <AnimatedCheckSvg className="w-3.5 h-3.5" strokeWidth={3} />
                                </span>
                              )}

                              <div className="flex items-start gap-3 pr-8">
                                <div
                                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-200 ${
                                    active ? 'bg-[#30272D] text-white' : 'bg-[#FAF0F2] text-[#30272D]'
                                  }`}
                                >
                                  <Icon className="w-5 h-5" />
                                </div>
                                <div>
                                  <div className="font-extrabold text-sm text-[#30272D]">{opt.title}</div>
                                  <p className="text-xs text-[#695862] mt-0.5 leading-relaxed">{opt.desc}</p>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {step === 4 && (
                    <div className="space-y-4">
                      <EncouragementPill text="Hampir selesai! Satu langkah terakhir." />
                      <div>
                        <h1 className="text-2xl font-extrabold text-[#30272D]">Fokus & Preferensi</h1>
                        <p className="text-sm text-[#695862] mt-1">
                          Atur niche utama kamu sekarang, atau lewati dulu dan lengkapi nanti di Profil.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#695862] uppercase tracking-wide mb-1.5">
                          Kategori / Niche Utama
                        </label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className="ch-select"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      {role === 'INFLUENCER' && (
                        <div className="p-3.5 rounded-2xl bg-[#FFF9FA] border border-[#EFDBE0] text-xs text-[#695862] leading-relaxed">
                          Akun <strong>Influencer</strong> otomatis dimulai sebagai <strong>Independent</strong> (bebas melamar langsung). Jika suatu saat diundang Agency, kamu bisa bergabung atau keluar kapan saja lewat menu <em>Kemitraan Management</em>.
                        </div>
                      )}

                      {role === 'AGENCY' && (
                        <div className="p-3.5 rounded-2xl bg-[#FFF9FA] border border-[#EFDBE0] text-xs text-[#695862] leading-relaxed">
                          Akun <strong>Agency / Management</strong> dapat langsung mencari kreator Independent di menu <em>Discover</em>, mengundang atau membuat akun talent baru, mengatur skema fee (<strong>Persentase %</strong> atau <strong>Nominal Tetap Rp</strong>), dan mengelola roster di menu <em>Monitor</em>.
                        </div>
                      )}

                      <div className="p-4 rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] text-xs text-[#4A4A4A] space-y-1">
                        <div className="font-extrabold text-[#30272D]">Ringkasan Akun</div>
                        <div>
                          <strong>{name}</strong> · {email}
                        </div>
                        <div className="text-[#695862]">
                          {ROLE_OPTIONS.find((r) => r.value === role)?.title}
                          {role === 'INFLUENCER' ? ' (Independent)' : ''} · {city || 'Jakarta'}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-7 pt-5 border-t border-[#EFDBE0] flex items-center justify-between gap-2.5">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={goBackward}
                      disabled={submitting}
                      className="group ch-btn ch-btn-secondary"
                    >
                      <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
                      Kembali
                    </button>
                  ) : (
                    <span className="text-xs text-[#695862]">
                      Sudah punya akun?{' '}
                      <Link to={loginHref} className="font-bold text-[#30272D] underline">
                        Masuk
                      </Link>
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    {step === 4 && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => completeRegistration({ skipOptional: true })}
                        className="ch-btn ch-btn-secondary ch-btn-sm"
                      >
                        Lewati dulu
                      </button>
                    )}

                    <button type="submit" disabled={submitting} className="group ch-btn ch-btn-primary">
                      {step < 4 ? (
                        <>
                          Lanjut
                          <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
                        </>
                      ) : submitting ? (
                        'Membuat akun...'
                      ) : (
                        <>
                          Buat Akun & Masuk
                          <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
