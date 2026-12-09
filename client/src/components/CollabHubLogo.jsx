import React from 'react';

export default function CollabHubLogo({
  size = 36,
  showWordmark = true,
  layout = 'horizontal',
  className = '',
}) {
  const isStacked = layout === 'stacked';

  return (
    <span
      className={`group inline-flex items-center ${
        isStacked ? 'flex-col gap-3' : 'gap-2.5'
      } ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="#3D2430" />
        <g transform="translate(32 32)">
          <g className="transition-transform duration-300 ease-out group-hover:rotate-12">
            {/* Dusty rose loop */}
            <rect
              x="-22"
              y="-9"
              width="44"
              height="18"
              rx="9"
              stroke="#C87D87"
              strokeWidth="5.2"
              transform="rotate(-45)"
            />

            {/* Cutouts where peach crosses over rose */}
            <line x1="4.5" y1="-9" x2="12.5" y2="-9" stroke="#3D2430" strokeWidth="9.5" transform="rotate(45)" />
            <line x1="-12.5" y1="9" x2="-4.5" y2="9" stroke="#3D2430" strokeWidth="9.5" transform="rotate(45)" />

            {/* Warm peach loop */}
            <rect
              x="-22"
              y="-9"
              width="44"
              height="18"
              rx="9"
              stroke="#F7D6D0"
              strokeWidth="5.2"
              transform="rotate(45)"
            />

            {/* Over-segments where rose crosses over peach */}
            <line x1="4.5" y1="-9" x2="12.5" y2="-9" stroke="#3D2430" strokeWidth="9.5" transform="rotate(-45)" />
            <line x1="4" y1="-9" x2="13" y2="-9" stroke="#C87D87" strokeWidth="5.2" transform="rotate(-45)" />
            <line x1="-12.5" y1="9" x2="-4.5" y2="9" stroke="#3D2430" strokeWidth="9.5" transform="rotate(-45)" />
            <line x1="-13" y1="9" x2="-4" y2="9" stroke="#C87D87" strokeWidth="5.2" transform="rotate(-45)" />
          </g>
        </g>
      </svg>

      {showWordmark && (
        <span
          className={`font-bold tracking-tight text-[#3D2430] whitespace-nowrap ${
            isStacked ? 'text-2xl' : 'text-lg'
          }`}
        >
          CollabHub
        </span>
      )}
    </span>
  );
}
