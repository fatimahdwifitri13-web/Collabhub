import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail, Lock, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import CollabHubLogo from '../../components/CollabHubLogo';

export default function ResetPasswordPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: { email, newPassword },
      });
      setDone(true);
      showToast(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link to="/login" className="group ch-btn ch-btn-secondary ch-btn-sm">
            <ArrowLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1" />
            Kembali ke Masuk
          </Link>
          <CollabHubLogo size={32} showWordmark layout="horizontal" />
        </div>

        <div className="ch-card p-6 sm:p-8">
          <div className="w-12 h-12 rounded-2xl bg-[#F7D6D0] text-[#30272D] flex items-center justify-center mb-4">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#30272D]">Lupa Kata Sandi</h1>
          <p className="text-sm text-[#695862] mt-1">
            Verifikasi email terdaftar Anda untuk mengatur kata sandi baru secara langsung.
          </p>

          {error && (
            <div className="mt-4 px-4 py-3 rounded-2xl bg-[#FFE4E6] text-[#9F1239] text-sm font-semibold border border-[#FECDD3]">
              {error}
            </div>
          )}

          {done ? (
            <div className="mt-5 p-5 rounded-2xl bg-[#DCFCE7] border border-[#BBF7D0] text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-[#166534] mx-auto" />
              <h3 className="font-bold text-[#166534]">Kata Sandi Diperbarui!</h3>
              <p className="text-xs text-[#166534]">
                Kata sandi akun <strong>{email}</strong> telah diperbarui di database.
              </p>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="ch-btn ch-btn-primary w-full"
              >
                Masuk Sekarang
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                  Email Terdaftar
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#858585] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nadia@creator.id"
                    className="ch-input pl-11"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                  Kata Sandi Baru
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#858585] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="ch-input pl-11"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">
                  Konfirmasi Kata Sandi Baru
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#858585] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="ch-input pl-11"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="ch-btn ch-btn-primary w-full py-3"
              >
                {submitting ? 'Memperbarui...' : 'Simpan Kata Sandi Baru'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
