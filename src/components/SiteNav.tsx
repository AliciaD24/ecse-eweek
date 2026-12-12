"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sprout } from "@/components/Sprout";

const LINKS = [
  { href: "/", label: "Home", icon: "⌂" },
  { href: "/schedule", label: "Schedule", icon: "▦" },
  { href: "/scunts", label: "Scunts", icon: "✦" },
  { href: "/gallery", label: "Photos", icon: "◉" },
  { href: "/points", label: "Points", icon: "▲" },
];

export function SiteNav() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-ink/90 backdrop-blur">
        <div className="h-0.5 bg-gradient-to-r from-accent-strong via-accent to-rust/70" aria-hidden />
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-black tracking-tight">
            <span className="rounded-md bg-accent px-1.5 py-0.5 text-sm text-accent-ink">ECSE</span>
            <span>E-Week</span>
            <Sprout className="h-5 w-5" />
          </Link>
          <nav className="hidden gap-1 sm:flex">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  isActive(l.href) ? "bg-panel-2 text-accent" : "text-muted hover:text-text"
                }`}
              >
                {l.label}
              </Link>
            ))}
            <Link
              href="/captains"
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                isActive("/captains") ? "bg-panel-2 text-accent" : "text-muted hover:text-text"
              }`}
            >
              Captains
            </Link>
          </nav>
          <Link href="/captains" className="text-xs text-muted sm:hidden">
            Captains
          </Link>
        </div>
      </header>
      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${
              isActive(l.href) ? "text-accent" : "text-muted"
            }`}
          >
            <span className="text-lg leading-none" aria-hidden>
              {l.icon}
            </span>
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
