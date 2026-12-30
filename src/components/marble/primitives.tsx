// Marble primitives: Slab (card), Button, PageHeader, SectionLabel.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function Slab({
  className = "",
  children,
  ...rest
}: ComponentProps<"section">) {
  return (
    <section className={`slab min-w-0 p-6 ${className}`} {...rest}>
      {children}
    </section>
  );
}

export function SectionLabel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2 className={`small-caps-label text-muted text-base ${className}`}>
      {children}
    </h2>
  );
}

export function PageHeader({
  title,
  kicker,
  children,
}: {
  title: string;
  kicker?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {kicker && (
          <p className="small-caps-label text-muted mb-1 text-sm">{kicker}</p>
        )}
        <h1 className="font-serif text-5xl leading-none font-semibold tracking-tight">
          {title}
        </h1>
      </div>
      {children}
    </header>
  );
}

type Variant = "primary" | "secondary" | "ghost";
const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-accent text-on-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_1px_2px_rgb(0_0_0/0.15)] hover:brightness-105",
  secondary: "border border-vein bg-surface text-ink hover:bg-surface-2",
  ghost: "text-muted hover:bg-surface-2 hover:text-ink",
};
const BTN =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:opacity-50";

export function Button({
  variant = "secondary",
  className = "",
  ...rest
}: ComponentProps<"button"> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`${BTN} ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}

export function ButtonLink({
  variant = "secondary",
  className = "",
  ...rest
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return (
    <Link className={`${BTN} ${VARIANTS[variant]} ${className}`} {...rest} />
  );
}
