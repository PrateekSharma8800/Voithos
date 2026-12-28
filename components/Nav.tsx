"use client";

/**
 * Nav.tsx — The top navigation bar, shown on every page.
 * It is a client component ("use client") because it needs the
 * current page (usePathname) in the browser to highlight the active
 * link, and the assistant's chosen name from Settings.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppData } from "@/lib/useAppData";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/goals", label: "Goals" },
  { href: "/checkin", label: "Check-in" },
  { href: "/settings", label: "Settings" },
];

export default function Nav() {
  const pathname = usePathname();
  const { data } = useAppData();
  // The brand is the name YOU gave your assistant (default: Voithos).
  const assistantName = data.settings.assistantName;

  return (
    <header className="border-b border-white/10 bg-ink/80 backdrop-blur sticky top-0 z-10">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        {/* Logo: small glowing orb + name */}
        <Link href="/" className="flex min-w-0 items-center gap-2 font-semibold tracking-wide">
          <span className="inline-block h-3 w-3 shrink-0 rounded-full bg-glow shadow-[0_0_12px_4px_rgba(34,211,238,0.7)]" />
          <span className="truncate">{assistantName}</span>
        </Link>

        <nav className="flex gap-1 sm:gap-2">
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-2.5 py-1.5 text-sm transition sm:px-3 ${
                  active
                    ? "bg-glow/15 text-glow"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
