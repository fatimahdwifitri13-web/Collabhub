import React, { useEffect, useState } from 'react';

const PALETTES = [
  'bg-[#F7D6D0] text-[#30272D]',
  'bg-[#EFDBE0] text-[#30272D]',
  'bg-[#E2B4BD] text-[#30272D]',
  'bg-[#30272D] text-white',
  'bg-[#7A2E4D] text-white',
];

function deriveInitials(initials, name) {
  if (initials && String(initials).trim()) {
    return String(initials).trim().slice(0, 2).toUpperCase();
  }
  if (name && String(name).trim()) {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return 'CH';
}

export default function Avatar({
  src = null,
  initials = '',
  name = '',
  size = 'md',
  seed = 0,
  shape = 'rounded', // 'rounded' (rounded-2xl) | 'circle' (rounded-full)
  className = '',
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const sizes = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-14 h-14 text-base',
    xl: 'w-16 h-16 text-lg',
    '2xl': 'w-[76px] h-[76px] text-xl',
  };

  const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';
  const displayInitials = deriveInitials(initials, name);
  const palette =
    PALETTES[Math.abs(Number(seed) || (displayInitials.charCodeAt(0) || 0)) % PALETTES.length];

  const validSrc = typeof src === 'string' && src.trim() && !imgFailed ? src.trim() : null;

  if (validSrc) {
    return (
      <div
        className={`${radiusClass} overflow-hidden shrink-0 select-none bg-[#FAF0F2] border border-[#E2B4BD]/60 ${
          sizes[size] || sizes.md
        } ${className}`}
      >
        <img
          src={validSrc}
          alt={name || displayInitials}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${radiusClass} font-extrabold flex items-center justify-center shrink-0 select-none ${
        sizes[size] || sizes.md
      } ${palette} ${className}`}
    >
      {displayInitials}
    </div>
  );
}
