"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { setTheme, usePrefs } from "@/lib/prefs/prefs";
import {
  IconCalendar,
  IconChisel,
  IconColumn,
  IconDumbbell,
  IconImport,
  IconLock,
  IconMoon,
  IconRun,
  IconScale,
  IconSettings,
  IconSun,
} from "./icons";

const NAV = [
  { href: "/", label: "Statue", Icon: IconColumn },
  { href: "/import", label: "Import", Icon: IconImport },
  { href: "/owner", label: "Garmin sync", Icon: IconLock },
  { href: "/body", label: "Body", Icon: IconScale },
  { href: "/history", label: "History", Icon: IconCalendar },
  { href: "/exercises", label: "Exercises", Icon: IconDumbbell },
  { href: "/next", label: "Next workout", Icon: IconChisel },
  { href: "/running", label: "Running", Icon: IconRun },
  { href: "/settings", label: "Settings", Icon: IconSettings },
] as const;

function Nav({ id, onNavigate }: { id?: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav
      id={id}
      aria-label="Main"
      className="flex flex-col gap-0.5"
      onClick={onNavigate}
    >
      {NAV.map(({ href, label, Icon }) => {
        const active =
          href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-[0.95rem] transition-colors ${
              active
                ? "bg-surface-2 text-ink font-medium shadow-[inset_2px_0_0_var(--accent)]"
                : "text-muted hover:bg-surface-2 hover:text-ink"
            }`}
          >
            <Icon className={active ? "text-accent-text" : ""} />
            <span className="flex-1">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function Footer() {
  const { theme } = usePrefs();
  return (
    <div className="mt-auto flex flex-col gap-3 px-2">
      <p className="text-muted flex items-start gap-2 text-xs leading-snug">
        <IconLock className="mt-px h-4 w-4 shrink-0" />
        Your data stays on this device.
      </p>
      <button
        type="button"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className="border-vein text-muted hover:text-ink flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
        aria-label={`Switch to ${theme === "dark" ? "Carrara (light)" : "Nero Marquina (dark)"} theme`}
      >
        {theme === "dark" ? <IconSun /> : <IconMoon />}
        {theme === "dark" ? "Carrara" : "Nero Marquina"}
      </button>
    </div>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* Phones: a bar with the menu folded away (NFR-06). */}
      <header className="border-vein bg-surface sticky top-0 z-30 border-b px-4 py-3 md:hidden print:hidden">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="The David, home"
            className="font-serif text-xl font-semibold tracking-[0.18em] uppercase"
          >
            The David
          </Link>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="phone-menu"
            onClick={() => setOpen(!open)}
            className="border-vein rounded-lg border px-4 py-2 text-sm font-medium"
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
        {open && (
          <div className="mt-3 flex max-h-[calc(100dvh-5rem)] flex-col gap-4 overflow-y-auto">
            <Nav id="phone-menu" onNavigate={() => setOpen(false)} />
            <Footer />
          </div>
        )}
      </header>
      <aside className="border-vein bg-surface/70 sticky top-0 hidden h-screen w-60 shrink-0 flex-col overflow-y-auto border-r px-4 py-6 backdrop-blur-sm md:flex">
        <Link href="/" className="mb-8 block px-2" aria-label="The David, home">
          <span className="text-muted block font-serif text-[0.8rem] tracking-[0.35em] uppercase">
            The
          </span>
          <span className="-mt-1 block font-serif text-[2rem] leading-none font-semibold tracking-[0.18em] uppercase">
            David
          </span>
          <span className="bg-accent mt-2 block h-px w-16" />
        </Link>
        <Nav />
        <Footer />
      </aside>
    </>
  );
}
