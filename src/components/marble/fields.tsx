// Form controls in the marble style. Labels are always visible (no placeholder-only fields).
import type { ComponentProps, ReactNode } from "react";

export const inputClass =
  "w-full rounded-lg border border-vein bg-surface px-3 py-2 text-sm text-ink tabular-nums shadow-[inset_0_1px_2px_rgb(0_0_0/0.06)] focus:border-accent focus:outline-none disabled:opacity-60";

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${className}`}>
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-muted text-xs">{hint}</span>}
    </label>
  );
}

export function Input(props: ComponentProps<"input">) {
  return (
    <input {...props} className={`${inputClass} ${props.className ?? ""}`} />
  );
}

export function Select(props: ComponentProps<"select">) {
  return (
    <select {...props} className={`${inputClass} ${props.className ?? ""}`} />
  );
}

/** Segmented choice (radio group), same look as the unit switches in Settings. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | undefined;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="border-vein bg-surface-2 inline-flex w-fit max-w-full overflow-x-auto rounded-lg border p-0.5"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`rounded-md px-2 py-1.5 text-sm whitespace-nowrap transition sm:px-3 ${on ? "bg-surface text-ink font-medium shadow-sm" : "text-muted hover:text-ink"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Today as YYYY-MM-DD in local time. */
export function todayLocal(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}
