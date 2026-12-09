import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Globe } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import AvatarUploader from '../../components/AvatarUploader';

export default function AgencyPublicProfileEditPage() {
  const { user, refreshUser, updateUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [avatarInitials, setAvatarInitials] = useState(user?.avatarInitials || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || null);
  const [category, setCategory] = useState(user?.category || '');
  const [city, setCity] = useState(user?.city || '');
  const [websiteUrl, setWebsiteUrl] = useState(user?.websiteUrl || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setAvatarInitials(user.avatarInitials || '');
    setAvatarUrl(user.avatarUrl || null);
    setCategory(user.category || '');
    setCity(user.city || '');
    setWebsiteUrl(user.websiteUrl || '');
    setBio(user.bio || '');
  }, [user?.id]);

  const handleAvatarChange = async (nextUrl) => {
    setAvatarUrl(nextUrl);
    try {
      const res = await apiFetch('/users/me/profile', {
        method: 'PUT',
        body: { avatarUrl: nextUrl },
      });
      updateUser(res.user);
      await refreshUser();
      showToast(nextUrl ? 'Logo / foto Agency diperbarui.' : 'Foto Agency dihapus, kembali ke inisial.');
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
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-[#30272D]">Profil Publik Agency</h1>
          <p className="text-sm text-[#695862]">
            Tampilan resmi agensi Anda yang dilihat oleh Brand dan calon kreator.
          </p>
        </div>
        <Link to={`/agencies/${user.id}`} className="ch-btn ch-btn-secondary ch-btn-sm">
          <Globe className="w-3.5 h-3.5" />
          Pratinjau
        </Link>
      </div>

      <form onSubmit={handleSave} className="ch-card p-6 space-y-4">
        <div className="space-y-4 pb-4 border-b border-[#EFDBE0]">
          <AvatarUploader
            label="Logo / Foto Agency"
            value={avatarUrl}
            initials={avatarInitials || user.avatarInitials}
            name={name || user.name}
            seed={user.id}
            onChange={handleAvatarChange}
            onRemove={() => handleAvatarChange(null)}
          />

          <div className="flex items-center gap-3 flex-wrap">
            <label className="text-xs font-bold text-[#695862] uppercase">
              Inisial Agency (fallback jika tanpa foto):
            </label>
            <input
              type="text"
              maxLength={3}
              value={avatarInitials}
              onChange={(e) => setAvatarInitials(e.target.value.toUpperCase())}
              className="ch-input !py-1.5 max-w-[96px] font-extrabold text-center uppercase text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Nama Agency / Management</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="ch-input" />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Fokus Niche</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Contoh: Beauty, Tech & Lifestyle"
              className="ch-input"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Kota Basis</label>
            <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className="ch-input" />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Website Agency</label>
            <input type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} className="ch-input" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Profil & Keunggulan Agency</label>
          <textarea rows={4} value={bio} onChange={(e) => setBio(e.target.value)} className="ch-textarea" />
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="ch-btn ch-btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Profil Agency'}
          </button>
        </div>
      </form>
    </div>
  );
}
