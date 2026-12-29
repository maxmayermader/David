// "Carving…" progress: a chisel striking a marble block, chips flying, plus a determinate bar.
import type { Progress } from "@/lib/import/pipeline";

const CHIPS = [
  { x: 101, y: 50, dx: "14px", dy: "-18px", rot: "120deg", s: 3 },
  { x: 103, y: 53, dx: "22px", dy: "-6px", rot: "-90deg", s: 2.4 },
  { x: 100, y: 55, dx: "8px", dy: "-24px", rot: "200deg", s: 2 },
  { x: 104, y: 52, dx: "26px", dy: "-16px", rot: "60deg", s: 1.8 },
];

export function ChiselProgress({
  progress,
  cancelling,
}: {
  progress: Progress;
  cancelling: boolean;
}) {
  const { done, total, current } = progress;
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return (
    <div
      className="flex flex-col items-center gap-6 py-6"
      role="status"
      aria-live="polite"
    >
      <svg viewBox="0 0 180 110" className="w-56" aria-hidden="true">
        <defs>
          <linearGradient id="cp-block" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#f3f0ea" />
            <stop offset="1" stopColor="#d3cdc3" />
          </linearGradient>
          <filter id="cp-veins" x="0" y="0" width="100%" height="100%">
            <feTurbulence
              type="turbulence"
              baseFrequency="0.02 0.05"
              numOctaves="3"
              seed="5"
            />
            <feColorMatrix values="0 0 0 0 0.35 0 0 0 0 0.33 0 0 0 0 0.3 -3.2 0 0 0 1" />
            <feComponentTransfer>
              <feFuncA type="gamma" exponent="2.2" amplitude="0.7" />
            </feComponentTransfer>
          </filter>
          <clipPath id="cp-clip">
            <path d="M104 50 L120 40 L170 40 L170 98 L104 98 Z" />
          </clipPath>
        </defs>
        <ellipse cx="137" cy="101" rx="40" ry="4" fill="#000" opacity="0.1" />
        {/* Block with a chipped corner where the chisel works */}
        <path
          d="M104 50 L120 40 L170 40 L170 98 L104 98 Z"
          fill="url(#cp-block)"
          stroke="#8d877e"
          strokeWidth="0.8"
        />
        <rect
          x="100"
          y="36"
          width="74"
          height="66"
          filter="url(#cp-veins)"
          clipPath="url(#cp-clip)"
        />
        <path d="M104 50 L120 40" stroke="#8d877e" strokeWidth="0.8" />
        <circle className="chisel-dust" cx="104" cy="52" r="6" fill="#d9d3c9" />
        {CHIPS.map((c, i) => (
          <polygon
            key={i}
            className="chisel-chip"
            points={`${c.x},${c.y} ${c.x + c.s},${c.y + c.s * 0.4} ${c.x + c.s * 0.3},${c.y + c.s}`}
            fill="#ebe7df"
            stroke="#a59f95"
            strokeWidth="0.3"
            style={{
              ["--dx" as string]: c.dx,
              ["--dy" as string]: c.dy,
              ["--rot" as string]: c.rot,
              animationDelay: `${i * 0.02}s`,
            }}
          />
        ))}
        {/* Chisel */}
        <g className="chisel-tool">
          <g transform="translate(64 26) rotate(36)">
            <rect x="-4" y="-34" width="8" height="30" rx="3" fill="#8b6a3e" />
            <rect
              x="-4"
              y="-34"
              width="8"
              height="30"
              rx="3"
              fill="url(#cp-block)"
              opacity="0.12"
            />
            <rect x="-2.6" y="-5" width="5.2" height="34" fill="#a8a39b" />
            <path d="M-2.6 29 L2.6 29 L1.2 36 L-1.2 36 Z" fill="#8f8a82" />
          </g>
        </g>
      </svg>
      <div className="w-full max-w-md">
        <div className="mb-2 flex items-baseline justify-between text-sm">
          <span className="font-serif text-xl font-semibold">
            {cancelling ? "Stopping…" : "Carving…"}
          </span>
          <span className="text-muted tabular-nums">
            {done.toLocaleString()} / {total.toLocaleString()} files
          </span>
        </div>
        <div
          className="border-vein bg-surface-2 h-2 overflow-hidden rounded-full border"
          aria-hidden="true"
        >
          <div
            className="bg-accent h-full rounded-full transition-[width] duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-muted mt-2 truncate text-xs" title={current}>
          {current ?? "Opening files…"}
        </p>
        <p className="sr-only">{pct}% done</p>
      </div>
    </div>
  );
}
