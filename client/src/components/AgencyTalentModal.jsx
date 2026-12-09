import React, { useEffect, useState } from 'react';
import { Send, Percent, Banknote, Search, UserPlus, Save } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  CATEGORIES,
  formatCompactNumber,
  formatRupiah,
  normalizeSearchText,
} from '../lib/format';
import Avatar from './Avatar';
import Modal from './Modal';

export function FeeSchemeFields({
  feeType,
  onFeeTypeChange,
  commissionRate,
  onCommissionRateChange,
  fixedFee,
  onFixedFeeChange,
  compact = false,
}) {
  return (
    <div className={`rounded-2xl bg-[#FAF0F2] border border-[#EFDBE0] ${compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'}`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#695862]">
          Skema Fee Agency
        </span>
        <div className="inline-flex rounded-full bg-[#EFDBE0]/90 p-0.5">
          <button
            type="button"
            onClick={() => onFeeTypeChange('PERCENTAGE')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all duration-150 ${
              feeType === 'PERCENTAGE'
                ? 'bg-[#30272D] text-white'
                : 'text-[#5D4C56] hover:text-[#30272D]'
            }`}
          >
            <Percent className="w-3 h-3" />
            Persentase (%)
          </button>
          <button
            type="button"
            onClick={() => onFeeTypeChange('FIXED')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all duration-150 ${
              feeType === 'FIXED'
                ? 'bg-[#30272D] text-white'
                : 'text-[#5D4C56] hover:text-[#30272D]'
            }`}
          >
            <Banknote className="w-3 h-3" />
            Nominal Tetap (Rp)
          </button>
        </div>
      </div>

      {feeType === 'PERCENTAGE' ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-32">
              <input
                type="number"
                min={0}
                max={60}
                step="0.5"
                value={commissionRate}
                onChange={(e) => onCommissionRateChange(e.target.value)}
                className="ch-input !py-2 pr-8 text-sm font-extrabold text-center !bg-white"
                aria-label="Persentase Komisi Agency"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#695862]">%</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {[10, 15, 20, 25].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onCommissionRateChange(p)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                    Number(commissionRate) === p
                      ? 'bg-[#F7D6D0] border-[#30272D] text-[#30272D]'
                      : 'bg-white border-[#EFDBE0] text-[#695862] hover:border-[#C87D87]'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-[#695862]">
            Dihitung dari nilai bersih campaign setelah potongan biaya platform 5%.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[160px]">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#695862]">Rp</span>
              <input
                type="number"
                min={0}
                step={25000}
                value={fixedFee}
                onChange={(e) => onFixedFeeChange(e.target.value)}
                placeholder="300000"
                className="ch-input !py-2 pl-10 text-sm font-extrabold !bg-white"
                aria-label="Nominal Fee Tetap Agency"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {[200000, 300000, 500000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => onFixedFeeChange(amt)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                    Number(fixedFee) === amt
                      ? 'bg-[#F7D6D0] border-[#30272D] text-[#30272D]'
                      : 'bg-white border-[#EFDBE0] text-[#695862] hover:border-[#C87D87]'
                  }`}
                >
                  {formatRupiah(amt)}
                </button>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-[#695862]">
            Dipotong setelah biaya platform 5% (otomatis dibatasi maksimal senilai bersih campaign agar tidak minus).
          </p>
        </div>
      )}
    </div>
  );
}

export function AgencyTalentModal({
  open,
  onClose,
  initialMode = 'invite', // 'invite' | 'create'
  preselectedCreator = null,
  sentInvites = [],
  onSuccess,
}) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState(initialMode);

  // Invite tab state
  const [creators, setCreators] = useState([]);
  const [loadingCreators, setLoadingCreators] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [inviteFeeType, setInviteFeeType] = useState('PERCENTAGE');
  const [inviteRate, setInviteRate] = useState(20);
  const [inviteFixed, setInviteFixed] = useState(300000);
  const [busyInviteId, setBusyInviteId] = useState(null);

  // Streamlined 5-Field Create New Talent state (username auto-generated by backend from name)
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: 'creator123',
    category: CATEGORIES[0],
    agencyFeeType: 'PERCENTAGE',
    commissionRate: 20,
    agencyFixedFee: 300000,
  });
  const [creating, setCreating] = useState(false);

  const loadCreators = async (rawQ = '') => {
    setLoadingCreators(true);
    try {
      const normalized = normalizeSearchText(rawQ);
      const url = `/users/creators?includeAllForAgencySearch=true${
        normalized ? `&q=${encodeURIComponent(normalized)}` : ''
      }`;
      const res = await apiFetch(url);
      setCreators(res.creators || []);
    } catch {
      setCreators([]);
    } finally {
      setLoadingCreators(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    const initialSearch = preselectedCreator?.username ? `@${preselectedCreator.username}` : '';
    setSearchQuery(initialSearch);
    loadCreators(initialSearch);
  }, [open, initialMode, preselectedCreator]);

  const pendingInviteIds = new Set(
    (sentInvites || []).filter((inv) => inv.status === 'PENDING').map((inv) => inv.influencerId)
  );

  const handleSearchChange = (val) => {
    setSearchQuery(val);
    loadCreators(val);
  };

  const handleSendInvite = async (creator) => {
    setBusyInviteId(creator.id);
    try {
      const res = await apiFetch('/agency/invites', {
        method: 'POST',
        body: {
          influencerId: creator.id,
          agencyFeeType: inviteFeeType,
          commissionRate: inviteFeeType === 'PERCENTAGE' ? Number(inviteRate) : 0,
          commissionPct: inviteFeeType === 'PERCENTAGE' ? Number(inviteRate) : 0,
          agencyFixedFee: inviteFeeType === 'FIXED' ? Number(inviteFixed) : 0,
        },
      });
      showToast(res.message);
      if (onSuccess) await onSuccess('invite');
      if (preselectedCreator) {
        onClose();
      } else {
        await loadCreators(searchQuery);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyInviteId(null);
    }
  };

  const handleCreateTalent = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiFetch('/agency/talents/create', {
        method: 'POST',
        body: {
          name: createForm.name.trim(),
          email: createForm.email.trim(),
          password: createForm.password,
          category: createForm.category,
          agencyFeeType: createForm.agencyFeeType,
          commissionRate: createForm.agencyFeeType === 'PERCENTAGE' ? Number(createForm.commissionRate) : 0,
          agencyFixedFee: createForm.agencyFeeType === 'FIXED' ? Number(createForm.agencyFixedFee) : 0,
        },
      });
      showToast(res.message);
      setCreateForm({
        name: '',
        email: '',
        password: 'creator123',
        category: CATEGORIES[0],
        agencyFeeType: 'PERCENTAGE',
        commissionRate: 20,
        agencyFixedFee: 300000,
      });
      if (onSuccess) await onSuccess('create', res.talent);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  const normalizedQ = normalizeSearchText(searchQuery);
  const displayCreators = normalizedQ ? creators : creators.filter((c) => !c.agencyId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        preselectedCreator
          ? `Undang ${preselectedCreator.name}`
          : mode === 'create'
          ? 'Buat Akun Talent Baru'
          : 'Undang Talent ke Agency'
      }
      subtitle={
        preselectedCreator
          ? `Atur penawaran fee agency untuk @${preselectedCreator.username} sebelum mengirim undangan.`
          : mode === 'create'
          ? 'Isi 5 data inti untuk langsung mendaftarkan talent ke roster agency.'
          : 'Cari kreator berdasarkan nama, @username, atau email, atau buat akun baru.'
      }
      maxWidth="max-w-lg"
    >
      {!preselectedCreator && (
        <div className="p-1 rounded-2xl bg-[#EFDBE0]/75 grid grid-cols-2 gap-1 mb-4">
          <button
            type="button"
            onClick={() => {
              setMode('invite');
              loadCreators(searchQuery);
            }}
            className={`py-2 rounded-xl text-xs font-bold transition-all duration-150 ${
              mode === 'invite'
                ? 'bg-[#30272D] text-white'
                : 'text-[#5D4C56] hover:text-[#30272D]'
            }`}
          >
            Undang Kreator Terdaftar
          </button>
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`py-2 rounded-xl text-xs font-bold transition-all duration-150 ${
              mode === 'create'
                ? 'bg-[#30272D] text-white'
                : 'text-[#5D4C56] hover:text-[#30272D]'
            }`}
          >
            Buat Akun Talent Baru
          </button>
        </div>
      )}

      {mode === 'invite' ? (
        <div className="space-y-4">
          <FeeSchemeFields
            feeType={inviteFeeType}
            onFeeTypeChange={setInviteFeeType}
            commissionRate={inviteRate}
            onCommissionRateChange={setInviteRate}
            fixedFee={inviteFixed}
            onFixedFeeChange={setInviteFixed}
            compact
          />

          {preselectedCreator ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-[#EFDBE0] bg-white flex items-center gap-3">
                <Avatar initials={preselectedCreator.avatarInitials} size="md" seed={preselectedCreator.id} />
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-[#30272D] truncate">{preselectedCreator.name}</div>
                  <div className="text-xs font-semibold text-[#7A2E4D]">@{preselectedCreator.username}</div>
                  <div className="text-xs text-[#695862]">
                    {preselectedCreator.category || 'Kreator'} · {preselectedCreator.city || 'Indonesia'}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="ch-btn ch-btn-secondary">
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busyInviteId === preselectedCreator.id}
                  onClick={() => handleSendInvite(preselectedCreator)}
                  className="ch-btn ch-btn-primary"
                >
                  <Send className="w-4 h-4" />
                  {busyInviteId === preselectedCreator.id ? 'Mengirim...' : 'Kirim Undangan ke Agency'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                  Cari Kreator (Nama, @username, atau Email)
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#858585] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Contoh: @nadiaputri, dimas, atau email kreator..."
                    className="ch-input !py-2.5 pl-10 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {loadingCreators ? (
                  <p className="text-xs text-[#695862] text-center py-6">Mencari akun kreator...</p>
                ) : displayCreators.length === 0 ? (
                  <p className="text-xs text-[#695862] text-center py-6">
                    {normalizedQ
                      ? `Tidak ditemukan akun Influencer untuk "${searchQuery}".`
                      : 'Semua kreator terdaftar saat ini sudah tergabung di management.'}
                  </p>
                ) : (
                  displayCreators.map((c) => {
                    const inOwnRoster = c.agencyId && c.agencyId === user?.id;
                    const inOtherAgency = c.agencyId && c.agencyId !== user?.id;
                    const hasPendingInvite = pendingInviteIds.has(c.id);

                    return (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-2xl border border-[#EFDBE0] bg-white flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar initials={c.avatarInitials} size="sm" seed={c.id} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-[#30272D] truncate">{c.name}</span>
                              <span className="text-xs font-semibold text-[#7A2E4D]">@{c.username}</span>
                            </div>
                            <div className="text-xs text-[#695862] truncate tabular-nums">
                              {c.category || 'Kreator'} · {formatCompactNumber(c.stats?.totalFollowers || 0)} Followers
                            </div>
                          </div>
                        </div>

                        {inOwnRoster ? (
                          <span className="ch-badge ch-badge-done text-[11px] shrink-0">Sudah di Roster Anda</span>
                        ) : inOtherAgency ? (
                          <span className="ch-badge ch-badge-neutral text-[11px] shrink-0">Tergabung di Agency Lain</span>
                        ) : hasPendingInvite ? (
                          <span className="ch-badge ch-badge-pending text-[11px] shrink-0">Undangan Terkirim</span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyInviteId === c.id}
                            onClick={() => handleSendInvite(c)}
                            className="ch-btn ch-btn-primary ch-btn-sm shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {busyInviteId === c.id ? 'Mengirim...' : 'Undang'}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        /* STREAMLINED 5-FIELD CREATE NEW TALENT FORM */
        <form onSubmit={handleCreateTalent} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                Nama Lengkap / Panggung *
              </label>
              <input
                type="text"
                required
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                placeholder="Contoh: Tasya Anggraini"
                className="ch-input !py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                Kategori / Niche
              </label>
              <select
                value={createForm.category}
                onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
                className="ch-select !py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                Email Aktif *
              </label>
              <input
                type="email"
                required
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                placeholder="tasya@talent.id"
                className="ch-input !py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#695862] uppercase mb-1">
                Kata Sandi (Min. 6 Karakter) *
              </label>
              <input
                type="text"
                required
                minLength={6}
                value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                className="ch-input !py-2 text-sm"
              />
            </div>
          </div>

          <FeeSchemeFields
            feeType={createForm.agencyFeeType}
            onFeeTypeChange={(val) => setCreateForm({ ...createForm, agencyFeeType: val })}
            commissionRate={createForm.commissionRate}
            onCommissionRateChange={(val) => setCreateForm({ ...createForm, commissionRate: val })}
            fixedFee={createForm.agencyFixedFee}
            onFixedFeeChange={(val) => setCreateForm({ ...createForm, agencyFixedFee: val })}
            compact
          />

          <p className="text-[11px] text-[#695862] leading-relaxed">
            Detail media sosial, portofolio, dan rate card dapat dilengkapi setelah akun dibuat.
          </p>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="ch-btn ch-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={creating} className="ch-btn ch-btn-primary">
              <UserPlus className="w-4 h-4" />
              {creating ? 'Membuat Akun...' : 'Buat Akun & Tambah ke Roster'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function AgencyFeeModal({ open, onClose, talent, onSaved }) {
  const { showToast } = useToast();
  const [feeType, setFeeType] = useState('PERCENTAGE');
  const [commissionRate, setCommissionRate] = useState(20);
  const [fixedFee, setFixedFee] = useState(300000);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !talent) return;
    setFeeType(talent.agencyFeeType === 'FIXED' ? 'FIXED' : 'PERCENTAGE');
    setCommissionRate(talent.defaultCommissionPct ?? talent.commissionRate ?? 20);
    setFixedFee(talent.agencyFixedFee || 300000);
  }, [open, talent]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!talent) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/agency/talents/${talent.id}/commission`, {
        method: 'PUT',
        body: {
          agencyFeeType: feeType,
          commissionRate: feeType === 'PERCENTAGE' ? Number(commissionRate) : 0,
          commissionPct: feeType === 'PERCENTAGE' ? Number(commissionRate) : 0,
          agencyFixedFee: feeType === 'FIXED' ? Number(fixedFee) : 0,
        },
      });
      showToast(res.message);
      if (onSaved) await onSaved();
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={talent ? `Atur Fee · ${talent.name}` : 'Atur Skema Fee Talent'}
      subtitle="Perubahan langsung tersinkronisasi ke halaman Kemitraan & pencairan reward yang belum diklaim."
    >
      <form onSubmit={handleSave} className="space-y-4">
        <FeeSchemeFields
          feeType={feeType}
          onFeeTypeChange={setFeeType}
          commissionRate={commissionRate}
          onCommissionRateChange={setCommissionRate}
          fixedFee={fixedFee}
          onFixedFeeChange={setFixedFee}
        />

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="ch-btn ch-btn-secondary">
            Batal
          </button>
          <button type="submit" disabled={saving} className="ch-btn ch-btn-primary">
            {saving ? (
              'Menyimpan...'
            ) : (
              <>
                <Save className="w-4 h-4" />
                Simpan Skema Fee
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
