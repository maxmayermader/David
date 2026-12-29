"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  { href: "/body", label: "Body", Icon: IconScale },
  { href: "/history", label: "History", Icon: IconCalendar },
  { href: "/exercises", label: "Exercises", Icon: IconDumbbell },
  { href: "/next", label: "Next workout", Icon: IconChisel },
  { href: "/running", label: "Running", Icon: IconRun, soon: true },
  { href: "/settings", label: "Settings", Icon: IconSettings },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const { theme } = usePrefs();

  return (
    <aside className="border-vein bg-surface/70 sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r px-4 py-6 backdrop-blur-sm">
      <Link href="/" className="mb-8 block px-2" aria-label="The David, home">
        <span className="text-muted block font-serif text-[0.8rem] tracking-[0.35em] uppercase">
          The
        </span>
        <span className="-mt-1 block font-serif text-[2rem] leading-none font-semibold tracking-[0.18em] uppercase">
          David
        </span>
        <span className="bg-accent mt-2 block h-px w-16" />
      </Link>

      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {NAV.map(({ href, label, Icon, ...rest }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          const soon = "soon" in rest && rest.soon;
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
              {soon && (
                <span className="small-caps-label text-muted text-[0.7rem]">
                  soon
                </span>
              )}
            </Link>
          );
        })}
      </nav>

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
    </aside>
  );
}
