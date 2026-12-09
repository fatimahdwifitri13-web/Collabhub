import React from 'react';

const PALETTES = [
  'bg-[#F7D6D0] text-[#30272D]',
  'bg-[#EFDBE0] text-[#30272D]',
  'bg-[#E2B4BD] text-[#30272D]',
  'bg-[#30272D] text-white',
  'bg-[#7A2E4D] text-white',
];

export default function Avatar({ initials = 'CH', size = 'md', seed = 0, className = '' }) {
  const sizes = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-14 h-14 text-base',
    xl: 'w-16 h-16 text-lg',
  };
  const palette = PALETTES[Math.abs(Number(seed) || (initials?.charCodeAt(0) || 0)) % PALETTES.length];
  return (
    <div
      className={`rounded-2xl font-extrabold flex items-center justify-center shrink-0 select-none ${sizes[size] || sizes.md} ${palette} ${className}`}
    >
      {(initials || 'CH').slice(0, 2).toUpperCase()}
    </div>
  );
}
