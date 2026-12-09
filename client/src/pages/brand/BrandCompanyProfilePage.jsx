import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Globe } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import { CATEGORIES } from '../../lib/format';
import AvatarUploader from '../../components/AvatarUploader';

export default function BrandCompanyProfilePage() {
  const { user, refreshUser, updateUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [avatarInitials, setAvatarInitials] = useState(user?.avatarInitials || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || null);
  const [category, setCategory] = useState(user?.category || CATEGORIES[0]);
  const [city, setCity] = useState(user?.city || '');
  const [websiteUrl, setWebsiteUrl] = useState(user?.websiteUrl || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);

  const handleAvatarChange = async (nextUrl) => {
    setAvatarUrl(nextUrl);
    try {
      const res = await apiFetch('/users/me/profile', {
        method: 'PUT',
        body: { avatarUrl: nextUrl },
      });
      updateUser(res.user);
      await refreshUser();
      showToast(nextUrl ? 'Logo / foto profil Brand diperbarui.' : 'Foto profil dihapus, kembali ke inisial.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/users/me/profile', {
        method: 'PUT',
        body: { name, avatarInitials, avatarUrl, category, city, websiteUrl, bio },
      });
      updateUser(res.user);
      await refreshUser();
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold text-[#30272D]">Profil Perusahaan</h1>
          <p className="text-sm text-[#695862]">
            Informasi publik Brand yang dilihat oleh Influencer dan Agency sebelum mengajukan kerja sama.
          </p>
        </div>
        <Link to={`/brands/${user.id}`} className="ch-btn ch-btn-secondary ch-btn-sm shrink-0">
          <Globe className="w-3.5 h-3.5" />
          Pratinjau Publik
        </Link>
      </div>

      <form onSubmit={handleSave} className="ch-card p-6 space-y-4">
        <div className="space-y-4 pb-4 border-b border-[#EFDBE0]">
          <AvatarUploader
            label="Logo / Foto Profil Brand"
            value={avatarUrl}
            initials={avatarInitials || user.avatarInitials}
            name={name || user.name}
            seed={user.id}
            onChange={handleAvatarChange}
            onRemove={() => handleAvatarChange(null)}
          />

          <div className="flex items-center gap-3 flex-wrap">
            <label className="text-xs font-bold text-[#695862] uppercase">
              Inisial Logo Brand (fallback jika tanpa foto):
            </label>
            <input
              type="text"
              maxLength={3}
              value={avatarInitials}
              onChange={(e) => setAvatarInitials(e.target.value.toUpperCase())}
              className="ch-input !py-1.5 max-w-[96px] font-extrabold uppercase text-center text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Nama Brand / Perusahaan</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="ch-input" />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Industri</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="ch-select">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Kota Kantor</label>
            <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className="ch-input" />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Website Resmi</label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://perusahaan.id"
              className="ch-input"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Deskripsi Perusahaan</label>
          <textarea
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Ceritakan profil brand, nilai produk, dan audiens utama Anda..."
            className="ch-textarea"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button type="submit" disabled={saving} className="ch-btn ch-btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Profil Brand'}
          </button>
        </div>
      </form>
    </div>
  );
}
