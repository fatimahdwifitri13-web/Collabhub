import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  Save,
  ExternalLink,
  Camera,
  Loader2,
} from 'lucide-react';
import { apiFetch, uploadAvatarFile } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { CATEGORIES, PLATFORMS, formatAgencyFeeLabel, formatCompactNumber, formatRupiah } from '../../lib/format';
import Avatar from '../../components/Avatar';
import AvatarUploader from '../../components/AvatarUploader';
import Modal from '../../components/Modal';

export function CreatorProfileEditor({ targetUserId = 'me', title = 'Profil Saya', isAgencyView = false }) {
  const { user: authUser, refreshUser, updateUser } = useAuth();
  const { showToast } = useToast();
  const quickAvatarInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sectionTab, setSectionTab] = useState('ratecard'); // ratecard | portfolio | socials | bio
  const [recentAddedKey, setRecentAddedKey] = useState(null);
  const [quickUploading, setQuickUploading] = useState(false);

  // Bio form
  const [bioForm, setBioForm] = useState({ name: '', bio: '', city: '', category: CATEGORIES[0], isAvailable: true, avatarUrl: null });
  const [savingBio, setSavingBio] = useState(false);

  // Social Modal
  const [socialModal, setSocialModal] = useState({ open: false, editing: null });
  const [socialForm, setSocialForm] = useState({ platform: 'Instagram', handle: '', followers: 50000, engagementRate: 5.0, avgViews: 20000 });

  // Portfolio Modal
  const [portModal, setPortModal] = useState({ open: false, editing: null });
  const [portForm, setPortForm] = useState({ title: '', brandName: '', platform: 'TikTok', postUrl: '', metricsSummary: '' });

  // Rate Card Modal
  const [rcModal, setRcModal] = useState({ open: false, editing: null });
  const [rcForm, setRcForm] = useState({ platform: 'TikTok', deliverable: '', price: 1500000, turnaroundDays: 3, maxRevisions: 2, notes: '' });

  const resolvedId = targetUserId === 'me' ? authUser.id : Number(targetUserId);
  const apiPrefix = `/users/${targetUserId === 'me' ? 'me' : resolvedId}`;

  const load = async () => {
    try {
      const res = await apiFetch(`/users/${resolvedId}`);
      setProfile(res.user);
      setBioForm({
        name: res.user.name || '',
        bio: res.user.bio || '',
        city: res.user.city || '',
        category: res.user.category || CATEGORIES[0],
        isAvailable: Boolean(res.user.isAvailable),
        avatarUrl: res.user.avatarUrl || null,
      });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [resolvedId]);

  const handleAvatarChange = async (nextUrl) => {
    setBioForm((prev) => ({ ...prev, avatarUrl: nextUrl }));
    setProfile((prev) => (prev ? { ...prev, avatarUrl: nextUrl } : prev));
    try {
      const res = await apiFetch(`${apiPrefix}/profile`, {
        method: 'PUT',
        body: { avatarUrl: nextUrl },
      });
      setProfile((prev) => (prev ? { ...prev, ...res.user } : res.user));
      if (targetUserId === 'me') {
        updateUser(res.user);
        await refreshUser();
      }
      showToast(nextUrl ? 'Foto profil berhasil diperbarui.' : 'Foto profil dihapus, kembali ke inisial.');
    } catch (err) {
      showToast(err.message, 'error');
      await load();
    }
  };

  const handleQuickAvatarPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Format foto harus JPG, PNG, atau WEBP.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Ukuran foto maksimal 2MB.', 'error');
      return;
    }
    setQuickUploading(true);
    try {
      const uploaded = await uploadAvatarFile(file);
      await handleAvatarChange(uploaded.avatarUrl);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setQuickUploading(false);
    }
  };

  const handleSaveBio = async (e) => {
    e.preventDefault();
    setSavingBio(true);
    try {
      const res = await apiFetch(`${apiPrefix}/profile`, { method: 'PUT', body: bioForm });
      showToast(res.message);
      await load();
      if (targetUserId === 'me') {
        updateUser(res.user);
        await refreshUser();
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingBio(false);
    }
  };

  // Social CRUD
  const openSocial = (editing = null) => {
    setSocialForm(
      editing
        ? {
            platform: editing.platform,
            handle: editing.handle,
            followers: editing.followers,
            engagementRate: editing.engagementRate,
            avgViews: editing.avgViews,
          }
        : { platform: 'Instagram', handle: '', followers: 50000, engagementRate: 5.5, avgViews: 25000 }
    );
    setSocialModal({ open: true, editing });
  };

  const saveSocial = async (e) => {
    e.preventDefault();
    try {
      if (socialModal.editing) {
        await apiFetch(`${apiPrefix}/socials/${socialModal.editing.id}`, { method: 'PUT', body: socialForm });
        showToast('Akun media sosial diperbarui.');
      } else {
        const res = await apiFetch(`${apiPrefix}/socials`, { method: 'POST', body: socialForm });
        if (res.social?.id) setRecentAddedKey(`social-${res.social.id}`);
        showToast('Akun media sosial ditambahkan.');
      }
      setSocialModal({ open: false, editing: null });
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const deleteSocial = async (id) => {
    try {
      await apiFetch(`${apiPrefix}/socials/${id}`, { method: 'DELETE' });
      showToast('Akun media sosial dihapus.');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Portfolio CRUD
  const openPort = (editing = null) => {
    setPortForm(
      editing
        ? {
            title: editing.title,
            brandName: editing.brandName,
            platform: editing.platform,
            postUrl: editing.postUrl || '',
            metricsSummary: editing.metricsSummary || '',
          }
        : { title: '', brandName: '', platform: 'TikTok', postUrl: '', metricsSummary: '' }
    );
    setPortModal({ open: true, editing });
  };

  const savePort = async (e) => {
    e.preventDefault();
    try {
      if (portModal.editing) {
        await apiFetch(`${apiPrefix}/portfolio/${portModal.editing.id}`, { method: 'PUT', body: portForm });
        showToast('Portofolio diperbarui.');
      } else {
        const res = await apiFetch(`${apiPrefix}/portfolio`, { method: 'POST', body: portForm });
        if (res.item?.id) setRecentAddedKey(`port-${res.item.id}`);
        showToast('Portofolio berhasil ditambahkan.');
      }
      setPortModal({ open: false, editing: null });
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const deletePort = async (id) => {
    try {
      await apiFetch(`${apiPrefix}/portfolio/${id}`, { method: 'DELETE' });
      showToast('Item portofolio dihapus.');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Rate Card CRUD
  const openRc = (editing = null) => {
    setRcForm(
      editing
        ? {
            platform: editing.platform,
            deliverable: editing.deliverable,
            price: editing.price,
            turnaroundDays: editing.turnaroundDays,
            maxRevisions: editing.maxRevisions,
            notes: editing.notes || '',
          }
        : { platform: 'TikTok', deliverable: '', price: 1500000, turnaroundDays: 3, maxRevisions: 2, notes: '' }
    );
    setRcModal({ open: true, editing });
  };

  const saveRc = async (e) => {
    e.preventDefault();
    try {
      if (rcModal.editing) {
        await apiFetch(`${apiPrefix}/rate-cards/${rcModal.editing.id}`, { method: 'PUT', body: rcForm });
        showToast('Paket Rate Card diperbarui.');
      } else {
        const res = await apiFetch(`${apiPrefix}/rate-cards`, { method: 'POST', body: rcForm });
        if (res.item?.id) setRecentAddedKey(`rc-${res.item.id}`);
        showToast('Paket Rate Card berhasil ditambahkan.');
      }
      setRcModal({ open: false, editing: null });
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const deleteRc = async (id) => {
    try {
      await apiFetch(`${apiPrefix}/rate-cards/${id}`, { method: 'DELETE' });
      showToast('Paket Rate Card dihapus.');
      await load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <div className="ch-card p-8 text-center text-sm text-[#695862]">Memuat profil kreator...</div>;
  if (!profile) return null;

  const avgEr = profile.creatorStats?.avgEr || 0;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#30272D]">{title}</h1>
        <p className="text-sm text-[#695862]">
          {isAgencyView
            ? `Kelola biodata, media sosial, portofolio, dan rate card untuk talent ${profile.name}.`
            : 'Lengkapi profil profesional Anda agar mudah ditemukan oleh Brand.'}
        </p>
      </div>

      {/* Hero Summary Card matching Figma Influencer · Profil Saya */}
      <div className="ch-card p-6 space-y-4">
        <div className="flex items-start gap-4">
          <div className="relative shrink-0">
            <Avatar
              src={profile.avatarUrl}
              initials={profile.avatarInitials}
              name={profile.name}
              size="xl"
              seed={profile.id}
            />
            {quickUploading && (
              <div className="absolute inset-0 rounded-2xl bg-[#30272D]/55 flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-white animate-spin" />
              </div>
            )}
            <button
              type="button"
              disabled={quickUploading}
              onClick={() => quickAvatarInputRef.current?.click()}
              title="Ganti foto profil"
              aria-label="Ganti foto profil"
              className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#30272D] text-white border-2 border-white flex items-center justify-center hover:bg-[#7A2E4D] transition-all duration-150 active:scale-95"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
            <input
              ref={quickAvatarInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleQuickAvatarPick}
              className="hidden"
            />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-extrabold text-[#30272D]">{profile.name}</h2>
            <p className="text-sm text-[#695862]">
              {profile.category} · {profile.city || 'Indonesia'}
            </p>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className={`ch-badge ${profile.isAvailable ? 'ch-badge-done' : 'ch-badge-neutral'}`}>
                {profile.isAvailable ? 'Tersedia' : 'Tidak Tersedia'}
              </span>
              {profile.agency ? (
                <span className="ch-badge ch-badge-active">
                  Dikelola {profile.agency.name} ({formatAgencyFeeLabel(profile)})
                </span>
              ) : (
                <span className="ch-badge ch-badge-neutral">Independent</span>
              )}
            </div>
          </div>
        </div>

        {/* Social Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
          {profile.socialAccounts?.map((s) => (
            <div key={s.id} className="p-3 rounded-2xl bg-[#FAF0F2] text-center">
              <div className="text-lg font-extrabold text-[#30272D]">{formatCompactNumber(s.followers)}</div>
              <div className="text-xs font-bold text-[#695862]">{s.platform}</div>
              <div className="text-[11px] text-[#858585]">{s.handle} · ER {s.engagementRate}%</div>
            </div>
          ))}
        </div>

        <div className="ch-panel-peach px-4 py-3 text-sm font-bold text-[#30272D]">
          Rata-rata Engagement Rate: {avgEr}% · Total {formatCompactNumber(profile.creatorStats?.totalFollowers || 0)} pengikut
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { key: 'ratecard', label: `Rate Card (${profile.rateCardItems?.length || 0})` },
          { key: 'portfolio', label: `Portofolio (${profile.portfolioItems?.length || 0})` },
          { key: 'socials', label: `Media Sosial (${profile.socialAccounts?.length || 0})` },
          { key: 'bio', label: 'Edit Biodata' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setSectionTab(t.key)}
            className={`ch-chip ${sectionTab === t.key ? 'ch-chip-active' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* RATE CARD CRUD */}
      {sectionTab === 'ratecard' && (
        <div key="ratecard" className="space-y-3 animate-fade-up">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[#30272D]">Daftar Paket Rate Card</h3>
            <button type="button" onClick={() => openRc()} className="ch-btn ch-btn-primary ch-btn-sm">
              <Plus className="w-4 h-4" />
              Tambah Paket
            </button>
          </div>
          <div className="ch-card divide-y divide-[#EFDBE0]">
            {profile.rateCardItems?.length > 0 ? (
              profile.rateCardItems.map((rc) => (
                <div
                  key={rc.id}
                  className={`p-5 flex items-start justify-between gap-4 ${
                    recentAddedKey === `rc-${rc.id}` ? 'animate-fade-up bg-[#FFF9FA]' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="ch-badge ch-badge-neutral">{rc.platform}</span>
                      <span className="text-xs text-[#695862]">
                        {rc.turnaroundDays} hari kerja · maks {rc.maxRevisions}x revisi
                      </span>
                    </div>
                    <h4 className="font-bold text-[#30272D] mt-1.5">{rc.deliverable}</h4>
                    {rc.notes && <p className="text-xs text-[#695862] mt-1">{rc.notes}</p>}
                  </div>
                  <div className="text-right shrink-0 space-y-2">
                    <div className="font-extrabold text-base text-[#30272D]">{formatRupiah(rc.price)}</div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openRc(rc)}
                        className="ch-btn ch-btn-secondary ch-btn-sm px-2.5 ch-icon-press"
                        aria-label="Edit Rate Card"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRc(rc.id)}
                        className="ch-btn ch-btn-danger ch-btn-sm px-2.5 ch-icon-press"
                        aria-label="Hapus Rate Card"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-sm text-[#695862]">Belum ada paket Rate Card.</div>
            )}
          </div>
        </div>
      )}

      {/* PORTFOLIO CRUD */}
      {sectionTab === 'portfolio' && (
        <div key="portfolio" className="space-y-3 animate-fade-up">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[#30272D]">Galeri Portofolio</h3>
            <button type="button" onClick={() => openPort()} className="ch-btn ch-btn-primary ch-btn-sm">
              <Plus className="w-4 h-4" />
              Tambah Portofolio
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {profile.portfolioItems?.map((p) => (
              <div
                key={p.id}
                className={`ch-card p-5 space-y-2.5 ${
                  recentAddedKey === `port-${p.id}` ? 'animate-fade-up !border-[#E2B4BD]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="ch-badge ch-badge-neutral">{p.platform}</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openPort(p)}
                      className="ch-btn ch-btn-secondary ch-btn-sm px-2.5 ch-icon-press"
                      aria-label="Edit Portofolio"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePort(p.id)}
                      className="ch-btn ch-btn-danger ch-btn-sm px-2.5 ch-icon-press"
                      aria-label="Hapus Portofolio"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h4 className="font-bold text-[#30272D]">{p.title}</h4>
                <p className="text-xs text-[#695862]">Brand: <strong>{p.brandName}</strong></p>
                {p.metricsSummary && (
                  <p className="text-xs font-semibold text-[#7A2E4D] bg-[#FAF0F2] px-3 py-1.5 rounded-xl">
                    {p.metricsSummary}
                  </p>
                )}
                {p.postUrl && (
                  <a href={p.postUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-[#30272D] hover:underline">
                    Buka Tautan <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SOCIALS CRUD */}
      {sectionTab === 'socials' && (
        <div key="socials" className="space-y-3 animate-fade-up">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[#30272D]">Akun Media Sosial Terhubung</h3>
            <button type="button" onClick={() => openSocial()} className="ch-btn ch-btn-primary ch-btn-sm">
              <Plus className="w-4 h-4" />
              Tambah Akun
            </button>
          </div>
          <div className="ch-card divide-y divide-[#EFDBE0]">
            {profile.socialAccounts?.map((s) => (
              <div
                key={s.id}
                className={`p-5 flex items-center justify-between gap-4 ${
                  recentAddedKey === `social-${s.id}` ? 'animate-fade-up bg-[#FFF9FA]' : ''
                }`}
              >
                <div>
                  <span className="ch-badge ch-badge-active">{s.platform}</span>
                  <div className="font-extrabold text-[#30272D] mt-1">{s.handle}</div>
                  <div className="text-xs text-[#695862]">
                    {s.followers.toLocaleString('id-ID')} pengikut · ER {s.engagementRate}% · Avg {formatCompactNumber(s.avgViews)} views
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openSocial(s)}
                    className="ch-btn ch-btn-secondary ch-btn-sm px-2.5 ch-icon-press"
                    aria-label="Edit Media Sosial"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSocial(s.id)}
                    className="ch-btn ch-btn-danger ch-btn-sm px-2.5 ch-icon-press"
                    aria-label="Hapus Media Sosial"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BIO EDIT */}
      {sectionTab === 'bio' && (
        <form key="bio" onSubmit={handleSaveBio} className="ch-card p-6 space-y-4 animate-fade-up">
          <h3 className="font-extrabold text-[#30272D]">Edit Informasi Profil</h3>

          <AvatarUploader
            label={isAgencyView ? `Foto Profil ${profile.name}` : 'Foto Profil'}
            value={bioForm.avatarUrl}
            initials={profile.avatarInitials}
            name={bioForm.name || profile.name}
            seed={profile.id}
            onChange={handleAvatarChange}
            onRemove={() => handleAvatarChange(null)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Nama Tampilan</label>
              <input
                type="text"
                required
                value={bioForm.name}
                onChange={(e) => setBioForm({ ...bioForm, name: e.target.value })}
                className="ch-input"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Kota Domisili</label>
              <input
                type="text"
                value={bioForm.city}
                onChange={(e) => setBioForm({ ...bioForm, city: e.target.value })}
                className="ch-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Kategori / Niche</label>
              <select
                value={bioForm.category}
                onChange={(e) => setBioForm({ ...bioForm, category: e.target.value })}
                className="ch-select"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF0F2] w-full cursor-pointer">
                <input
                  type="checkbox"
                  checked={bioForm.isAvailable}
                  onChange={(e) => setBioForm({ ...bioForm, isAvailable: e.target.checked })}
                  className="w-4 h-4 accent-[#30272D]"
                />
                <span className="text-sm font-bold text-[#30272D]">Tersedia untuk campaign baru</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1.5">Bio Singkat</label>
            <textarea
              rows={3}
              value={bioForm.bio}
              onChange={(e) => setBioForm({ ...bioForm, bio: e.target.value })}
              className="ch-textarea"
            />
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={savingBio} className="ch-btn ch-btn-primary">
              <Save className="w-4 h-4" />
              {savingBio ? 'Menyimpan...' : 'Simpan Biodata'}
            </button>
          </div>
        </form>
      )}

      {/* MODALS */}
      <Modal
        open={rcModal.open}
        onClose={() => setRcModal({ open: false, editing: null })}
        title={rcModal.editing ? 'Edit Paket Rate Card' : 'Tambah Paket Rate Card'}
      >
        <form onSubmit={saveRc} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Platform</label>
              <select value={rcForm.platform} onChange={(e) => setRcForm({ ...rcForm, platform: e.target.value })} className="ch-select">
                {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Harga (IDR)</label>
              <input type="number" required min={100000} step={50000} value={rcForm.price} onChange={(e) => setRcForm({ ...rcForm, price: e.target.value })} className="ch-input" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Jenis Deliverable</label>
            <input type="text" required value={rcForm.deliverable} onChange={(e) => setRcForm({ ...rcForm, deliverable: e.target.value })} placeholder="Contoh: 1x TikTok Video + Keranjang Kuning" className="ch-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Estimasi Pengerjaan (Hari)</label>
              <input type="number" min={1} value={rcForm.turnaroundDays} onChange={(e) => setRcForm({ ...rcForm, turnaroundDays: e.target.value })} className="ch-input" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Maks. Revisi</label>
              <input type="number" min={0} value={rcForm.maxRevisions} onChange={(e) => setRcForm({ ...rcForm, maxRevisions: e.target.value })} className="ch-input" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Catatan Tambahan</label>
            <textarea rows={2} value={rcForm.notes} onChange={(e) => setRcForm({ ...rcForm, notes: e.target.value })} className="ch-textarea" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRcModal({ open: false, editing: null })} className="ch-btn ch-btn-secondary">Batal</button>
            <button type="submit" className="ch-btn ch-btn-primary">Simpan Paket</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={portModal.open}
        onClose={() => setPortModal({ open: false, editing: null })}
        title={portModal.editing ? 'Edit Portofolio' : 'Tambah Item Portofolio'}
      >
        <form onSubmit={savePort} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Judul Konten / Campaign</label>
            <input type="text" required value={portForm.title} onChange={(e) => setPortForm({ ...portForm, title: e.target.value })} className="ch-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Nama Brand</label>
              <input type="text" required value={portForm.brandName} onChange={(e) => setPortForm({ ...portForm, brandName: e.target.value })} className="ch-input" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Platform</label>
              <select value={portForm.platform} onChange={(e) => setPortForm({ ...portForm, platform: e.target.value })} className="ch-select">
                {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Ringkasan Performa (Opsional)</label>
            <input type="text" value={portForm.metricsSummary} onChange={(e) => setPortForm({ ...portForm, metricsSummary: e.target.value })} placeholder="Contoh: 150K views · 12K likes · ER 7,8%" className="ch-input" />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Tautan Publikasi (Opsional)</label>
            <input type="url" value={portForm.postUrl} onChange={(e) => setPortForm({ ...portForm, postUrl: e.target.value })} placeholder="https://..." className="ch-input" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPortModal({ open: false, editing: null })} className="ch-btn ch-btn-secondary">Batal</button>
            <button type="submit" className="ch-btn ch-btn-primary">Simpan Portofolio</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={socialModal.open}
        onClose={() => setSocialModal({ open: false, editing: null })}
        title={socialModal.editing ? 'Edit Akun Media Sosial' : 'Tambah Akun Media Sosial'}
      >
        <form onSubmit={saveSocial} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Platform</label>
              <select value={socialForm.platform} onChange={(e) => setSocialForm({ ...socialForm, platform: e.target.value })} className="ch-select">
                {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Handle / Username</label>
              <input type="text" required value={socialForm.handle} onChange={(e) => setSocialForm({ ...socialForm, handle: e.target.value })} placeholder="@namakreator" className="ch-input" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Followers</label>
              <input type="number" required min={0} value={socialForm.followers} onChange={(e) => setSocialForm({ ...socialForm, followers: e.target.value })} className="ch-input" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">ER (%)</label>
              <input type="number" step="0.1" required min={0} value={socialForm.engagementRate} onChange={(e) => setSocialForm({ ...socialForm, engagementRate: e.target.value })} className="ch-input" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#695862] uppercase mb-1">Avg Views</label>
              <input type="number" required min={0} value={socialForm.avgViews} onChange={(e) => setSocialForm({ ...socialForm, avgViews: e.target.value })} className="ch-input" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSocialModal({ open: false, editing: null })} className="ch-btn ch-btn-secondary">Batal</button>
            <button type="submit" className="ch-btn ch-btn-primary">Simpan Akun</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function InfluencerProfilePage() {
  return <CreatorProfileEditor targetUserId="me" title="Profil Saya" />;
}
