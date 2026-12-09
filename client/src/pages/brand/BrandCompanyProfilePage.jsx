import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Globe } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import { CATEGORIES } from '../../lib/format';
import Avatar from '../../components/Avatar';

export default function BrandCompanyProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [avatarInitials, setAvatarInitials] = useState(user?.avatarInitials || '');
  const [category, setCategory] = useState(user?.category || CATEGORIES[0]);
  const [city, setCity] = useState(user?.city || '');
  const [websiteUrl, setWebsiteUrl] = useState(user?.websiteUrl || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);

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
        <div className="flex items-center gap-4 pb-4 border-b border-[#EFDBE0]">
          <Avatar initials={avatarInitials || user.avatarInitials} size="xl" seed={user.id} />
          <div className="flex-1">
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1">
              Inisial Logo Brand (2-3 huruf)
            </label>
            <input
              type="text"
              maxLength={3}
              value={avatarInitials}
              onChange={(e) => setAvatarInitials(e.target.value.toUpperCase())}
              className="ch-input max-w-[120px] font-extrabold uppercase text-center"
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
