import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, LogOut, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import { getRoleLabel } from '../../lib/format';
import Avatar from '../../components/Avatar';

export default function AccountSettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [username, setUsername] = useState(user?.username || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/auth/account', {
        method: 'PUT',
        body: {
          name,
          email,
          username,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        },
      });
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast('Sesi berakhir. Anda telah keluar dengan aman.', 'info');
    navigate('/login');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#30272D]">Pengaturan Akun & Keamanan</h1>
        <p className="text-sm text-[#695862]">
          Kelola kredensial login dan keamanan akun CollabHub Anda.
        </p>
      </div>

      <div className="ch-card p-6 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3.5">
          <Avatar src={user?.avatarUrl} initials={user?.avatarInitials} name={user?.name} size="lg" seed={user?.id} />
          <div>
            <h2 className="font-extrabold text-[#30272D]">{user?.name}</h2>
            <p className="text-xs text-[#695862]">@{user?.username} · {user?.email}</p>
            <span className="ch-badge ch-badge-active mt-1.5">{getRoleLabel(user)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#166534] bg-[#DCFCE7] px-3 py-1.5 rounded-full font-bold">
          <ShieldCheck className="w-4 h-4" />
          Akun Terverifikasi
        </div>
      </div>

      <form onSubmit={handleSave} className="ch-card p-6 space-y-4">
        <h3 className="font-bold text-base text-[#30272D]">Informasi Kredensial</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Nama Akun</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="ch-input" />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Username</label>
            <input type="text" required value={username} onChange={(e) => setUsername(e.target.value)} className="ch-input" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Alamat Email</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="ch-input" />
        </div>

        <div className="pt-4 border-t border-[#EFDBE0] space-y-3">
          <h4 className="font-bold text-sm text-[#30272D]">Ubah Kata Sandi (Opsional)</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Kata Sandi Saat Ini</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Diperlukan jika mengubah sandi"
                className="ch-input"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Kata Sandi Baru</label>
              <input
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="ch-input"
              />
            </div>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button type="submit" disabled={saving} className="ch-btn ch-btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>

      <div className="ch-card p-6 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h3 className="font-bold text-[#30272D]">Keluar dari Sesi Aktif</h3>
          <p className="text-xs text-[#695862] mt-0.5">
            Menghapus token autentikasi perangkat ini tanpa menghapus data campaign atau kolaborasi Anda di database.
          </p>
        </div>
        <button type="button" onClick={handleLogout} className="ch-btn ch-btn-danger">
          <LogOut className="w-4 h-4" />
          Keluar Akun
        </button>
      </div>
    </div>
  );
}
