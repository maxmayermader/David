// Empty-state illustration: an uncarved marble block with a figure waiting inside (dashed contour).
import { useId } from "react";

export function UncarvedBlock({ className = "" }: { className?: string }) {
  const p = `ub${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 220 200" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}-front`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#f3f0ea" />
          <stop offset="1" stopColor="#d9d3c9" />
        </linearGradient>
        <linearGradient id={`${p}-top`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fbfaf6" />
          <stop offset="1" stopColor="#e9e5dd" />
        </linearGradient>
        <linearGradient id={`${p}-side`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cfc9bf" />
          <stop offset="1" stopColor="#b7b0a5" />
        </linearGradient>
        <filter id={`${p}-v`} x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="turbulence"
            baseFrequency="0.014 0.035"
            numOctaves="4"
            seed="21"
          />
          <feColorMatrix values="0 0 0 0 0.35 0 0 0 0 0.33 0 0 0 0 0.3 -3.2 0 0 0 1" />
          <feComponentTransfer>
            <feFuncA type="gamma" exponent="2.2" amplitude="0.7" />
          </feComponentTransfer>
        </filter>
        <clipPath id={`${p}-clip`}>
          <path d="M40 52 L150 52 L150 182 L40 182 Z M40 52 L80 28 L190 28 L150 52 Z M150 52 L190 28 L190 158 L150 182 Z" />
        </clipPath>
      </defs>
      <ellipse cx="115" cy="186" rx="88" ry="8" fill="#000" opacity="0.08" />
      <path d="M40 52 L80 28 L190 28 L150 52 Z" fill={`url(#${p}-top)`} />
      <path d="M150 52 L190 28 L190 158 L150 182 Z" fill={`url(#${p}-side)`} />
      <path d="M40 52 L150 52 L150 182 L40 182 Z" fill={`url(#${p}-front)`} />
      <rect
        x="40"
        y="28"
        width="150"
        height="154"
        filter={`url(#${p}-v)`}
        clipPath={`url(#${p}-clip)`}
      />
      <g fill="none" stroke="#8d877e" strokeWidth="0.8" strokeOpacity="0.7">
        <path d="M40 52 L80 28 L190 28 L150 52 Z M150 52 L190 28 L190 158 L150 182 M40 52 L40 182 L150 182 L150 52" />
      </g>
      {/* The figure inside, waiting to be freed */}
      <g
        fill="none"
        stroke="#9a7a46"
        strokeWidth="1"
        strokeDasharray="2.5 2.5"
        strokeLinecap="round"
        opacity="0.85"
      >
        <ellipse cx="95" cy="72" rx="7" ry="9" />
        <path d="M89 81 C84 84 78 86 76 92 L74 118 L77 136 M101 81 C106 84 112 86 114 92 L116 118 L113 136" />
        <path d="M85 92 C84 106 85 118 87 126 L86 150 L85 172 M105 92 C106 106 105 118 103 126 L105 150 L108 172" />
        <path d="M87 126 C92 129 98 129 103 126" />
      </g>
      {/* Chisel resting on the block */}
      <g transform="translate(160 70) rotate(38)">
        <rect x="-3" y="-30" width="6" height="26" rx="2.5" fill="#8b6a3e" />
        <rect x="-2" y="-5" width="4" height="22" fill="#a8a39b" />
        <path d="M-2 17 L2 17 L1 22 L-1 22 Z" fill="#8f8a82" />
      </g>
    </svg>
  );
}
