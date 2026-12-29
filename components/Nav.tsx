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
import { useAuth } from "@/lib/useAuth";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/chat", label: "Chat" },
  { href: "/goals", label: "Goals" },
  { href: "/checkin", label: "Check-in" },
  { href: "/settings", label: "Settings" },
];

export default function Nav() {
  const pathname = usePathname();
  const { data } = useAppData();
  const { user, authLoaded, signOut, cloudConfigured } = useAuth();
  const avatarUrl = (user?.user_metadata?.avatar_url as string | undefined) ?? null;
  // The brand is the name YOU gave your assistant (default: Voithos).
  const assistantName = data.settings.assistantName;

  return (
    <header className="sticky top-0 z-20 border-b border-cyan-300/10 bg-[#04070f]/70 shadow-[0_10px_40px_-18px_rgba(34,211,238,0.45)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        {/* Logo: small glowing orb + name */}
        <Link href="/" className="flex min-w-0 items-center gap-2.5 font-semibold tracking-wide transition hover:[text-shadow:0_0_16px_rgba(34,211,238,0.8)]">
          <span className="relative inline-grid h-6 w-6 shrink-0 place-items-center">
            <span className="absolute inset-0 animate-[orb-spin_9s_linear_infinite] rounded-full border border-dashed border-cyan-300/50" />
            <span className="h-2.5 w-2.5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#ecfeff,#22d3ee_60%,#0e7490)] shadow-[0_0_14px_4px_rgba(34,211,238,0.75)]" />
          </span>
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
                    ? "border border-cyan-300/30 bg-cyan-400/10 text-glow shadow-[0_0_16px_rgba(34,211,238,0.35)]"
                    : "border border-transparent text-slate-300 hover:border-white/10 hover:bg-white/5 hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            );
          })}

          {/* Phase 3: login state. Hidden entirely in local mode. */}
          {cloudConfigured && authLoaded &&
            (user ? (
              <span className="ml-1 flex items-center gap-2">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarUrl}
                    alt=""
                    className="h-6 w-6 rounded-full border border-cyan-300/40"
                    title={user.email ?? undefined}
                  />
                ) : (
                  <span
                    className="hidden max-w-[9rem] truncate text-xs text-slate-400 sm:block"
                    title={user.email ?? undefined}
                  >
                    {user.email}
                  </span>
                )}
                <button
                  onClick={signOut}
                  className="rounded-full border border-white/10 px-2.5 py-1.5 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white sm:px-3"
                >
                  Log out
                </button>
              </span>
            ) : (
              <Link
                href="/login"
                className={`ml-1 rounded-full px-2.5 py-1.5 text-sm transition sm:px-3 ${
                  pathname === "/login"
                    ? "border border-cyan-300/30 bg-cyan-400/10 text-glow"
                    : "border border-cyan-300/25 text-cyan-100 hover:bg-cyan-400/10"
                }`}
              >
                Log in
              </Link>
            ))}
        </nav>
      </div>
    </header>
  );
}
