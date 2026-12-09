import React, { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, Trash2, Upload } from 'lucide-react';
import Avatar from './Avatar';
import { uploadAvatarFile } from '../lib/api';
import { useToast } from '../context/ToastContext';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024; // 2MB

export default function AvatarUploader({
  value = null,
  initials = 'CH',
  name = '',
  seed = 0,
  label = 'Foto Profil',
  helperText = 'JPG, PNG, atau WEBP · Maks. 2MB',
  shape = 'rounded',
  compact = false,
  onChange,
  onRemove,
  inputRef: externalInputRef,
}) {
  const { showToast } = useToast();
  const internalRef = useRef(null);
  const fileInputRef = externalInputRef || internalRef;

  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const activeSrc = previewUrl || value || null;

  const openPicker = () => {
    if (uploading) return;
    setErrorMsg('');
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');

    if (!ALLOWED_TYPES.includes(file.type)) {
      const msg = 'Format foto harus JPG, PNG, atau WEBP.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    if (file.size > MAX_BYTES) {
      const msg = 'Ukuran foto maksimal 2MB.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setUploading(true);

    try {
      const res = await uploadAvatarFile(file);
      const uploadedUrl = res.avatarUrl;
      if (onChange) {
        await onChange(uploadedUrl);
      }
      setPreviewUrl(null);
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      setPreviewUrl(null);
      URL.revokeObjectURL(objectUrl);
      const msg = err.message || 'Gagal mengunggah foto profil.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveClick = async () => {
    if (uploading) return;
    setErrorMsg('');
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (onRemove) {
      await onRemove();
    } else if (onChange) {
      await onChange(null);
    }
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      {label && (
        <label className="block text-xs font-bold text-[#695862] uppercase tracking-wide">{label}</label>
      )}

      <div
        className={`flex items-center gap-4 flex-wrap ${
          compact
            ? 'p-3.5 rounded-2xl bg-[#FAF0F2]/80 border border-[#EFDBE0]'
            : 'p-4 rounded-2xl bg-[#FAF0F2]/75 border border-[#EFDBE0]'
        }`}
      >
        {/* Left: Avatar Preview + Small Camera Overlay */}
        <div className="relative shrink-0">
          <Avatar
            src={activeSrc}
            initials={initials}
            name={name}
            seed={seed}
            shape={shape}
            size={compact ? 'xl' : '2xl'}
            className="border border-[#E2B4BD]"
          />

          {uploading && (
            <div
              className={`absolute inset-0 bg-[#30272D]/55 flex items-center justify-center ${
                shape === 'circle' ? 'rounded-full' : 'rounded-2xl'
              }`}
            >
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            </div>
          )}

          <button
            type="button"
            onClick={openPicker}
            disabled={uploading}
            aria-label="Pilih atau ganti foto profil"
            className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#30272D] text-white border-2 border-white flex items-center justify-center hover:bg-[#7A2E4D] transition-all duration-150 active:scale-95 disabled:opacity-60"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Actions + Helper Text */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={openPicker}
              disabled={uploading}
              className="ch-btn ch-btn-secondary ch-btn-sm"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Mengunggah...' : activeSrc ? 'Ganti Foto' : 'Pilih Foto'}
            </button>

            {activeSrc && !uploading && (
              <button
                type="button"
                onClick={handleRemoveClick}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#9F1239] hover:bg-[#FFE4E6] transition-colors active:scale-[0.97]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Foto
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#695862]">{helperText}</p>
          {errorMsg && <p className="text-[11px] font-bold text-[#9F1239] animate-fade-up">{errorMsg}</p>}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileSelected}
          className="hidden"
        />
      </div>
    </div>
  );
}
