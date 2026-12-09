import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Globe } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import Avatar from '../../components/Avatar';

export default function AgencyPublicProfileEditPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [avatarInitials, setAvatarInitials] = useState(user?.avatarInitials || '');
  const [category, setCategory] = useState(user?.category || '');
  const [city, setCity] = useState(user?.city || '');
  const [websiteUrl, setWebsiteUrl] = useState(user?.websiteUrl || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setAvatarInitials(user.avatarInitials || '');
    setCategory(user.category || '');
    setCity(user.city || '');
    setWebsiteUrl(user.websiteUrl || '');
    setBio(user.bio || '');
  }, [user?.id]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/users/me/profile', {
        method: 'PUT',
        body: { name, avatarInitials, category, city, websiteUrl, bio },
      });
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
        <div className="flex items-center gap-4 pb-4 border-b border-[#EFDBE0]">
          <Avatar initials={avatarInitials || user.avatarInitials} size="xl" seed={user.id} />
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Inisial Agency</label>
            <input
              type="text"
              maxLength={3}
              value={avatarInitials}
              onChange={(e) => setAvatarInitials(e.target.value.toUpperCase())}
              className="ch-input max-w-[110px] font-extrabold text-center uppercase"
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
