// Small line icons drawn for The David (1.5px strokes, 20px box). Decorative: always paired with text.
import type { SVGProps } from "react";

const base = {
  width: 20,
  height: 20,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

type P = SVGProps<SVGSVGElement>;

/** Ionic column: the dashboard. */
export const IconColumn = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 4.5h12M5 6.5h10M6.5 6.5v9M10 6.5v9M13.5 6.5v9M4.5 15.5h11M3.5 17.5h13" />
    <path d="M4 4.5c0-1.2 1-1.5 1.8-1M16 4.5c0-1.2-1-1.5-1.8-1" />
  </svg>
);
export const IconImport = (p: P) => (
  <svg {...base} {...p}>
    <path d="M10 3v9M6.5 8.5 10 12l3.5-3.5M3.5 12.5v3a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-3" />
  </svg>
);
export const IconCalendar = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3" y="4.5" width="14" height="12.5" rx="1.5" />
    <path d="M3 8.5h14M7 3v3M13 3v3" />
  </svg>
);
export const IconDumbbell = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6.5 10h7M2.5 8v4M17.5 8v4" />
    <rect x="4" y="6" width="2.5" height="8" rx="0.8" />
    <rect x="13.5" y="6" width="2.5" height="8" rx="0.8" />
  </svg>
);
/** Chisel: next workout / progressive overload. */
export const IconChisel = (p: P) => (
  <svg {...base} {...p}>
    <path d="m11.5 8.5 5-5M10 10l1.5-1.5M10 10l-5.5 5.5-1.5.5.5-1.5L9 9z" />
    <path d="m13.5 4.5 2 2" />
  </svg>
);
export const IconRun = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="12.5" cy="3.8" r="1.4" />
    <path d="m8 17 2.5-4.5L13 14l1 3.5M10.5 12.5 11 8l-3 1.5L6.5 12M11 8l2.5 2.5 3 .5" />
  </svg>
);
export const IconSettings = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8.6 2.8h2.8l.4 2 1.6.9 1.9-.7 1.4 2.4-1.5 1.3v1.8l1.5 1.3-1.4 2.4-1.9-.7-1.6.9-.4 2H8.6l-.4-2-1.6-.9-1.9.7-1.4-2.4 1.5-1.3V9.1L3.3 7.8l1.4-2.4 1.9.7 1.6-.9z" />
    <circle cx="10" cy="10" r="2.3" />
  </svg>
);
export const IconSun = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="10" cy="10" r="3.2" />
    <path d="M10 2.5v1.5M10 16v1.5M2.5 10H4M16 10h1.5M4.7 4.7l1 1M14.3 14.3l1 1M4.7 15.3l1-1M14.3 5.7l1-1" />
  </svg>
);
export const IconMoon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M15.5 12.2A6 6 0 0 1 7.8 4.5a6 6 0 1 0 7.7 7.7z" />
  </svg>
);
export const IconLock = (p: P) => (
  <svg {...base} {...p}>
    <rect x="4.5" y="9" width="11" height="8" rx="1.5" />
    <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
  </svg>
);
/** Bathroom scale: body data. */
export const IconScale = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3" y="3" width="14" height="14" rx="3" />
    <path d="M7 7.5a4 4 0 0 1 6 0M10 7.5l1.2-1.7" />
  </svg>
);
