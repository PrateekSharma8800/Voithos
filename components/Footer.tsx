"use client";

/**
 * Footer.tsx — The small line at the bottom of every page.
 * It is a client component because it shows the name the user
 * gave their assistant in Settings (default: Voithos).
 */

import Link from "next/link";
import { useAppData } from "@/lib/useAppData";
import { useAuth } from "@/lib/useAuth";

export default function Footer() {
  const { data } = useAppData();
  const { user, cloudConfigured } = useAuth();

  const status = !cloudConfigured
    ? "local mode — your data stays in this browser"
    : user
      ? "synced to your account"
      : "log in to sync across devices";

  return (
    <footer className="mx-auto max-w-5xl px-4 pb-10 pt-6 text-center text-xs tracking-wide text-slate-500">
      {data.settings.assistantName} · Phase 3 (calendar + reminders) · {status}
      <span className="mt-2 block">
        <Link href="/privacy" className="underline-offset-4 transition hover:text-cyan-200 hover:underline">
          Privacy
        </Link>
        {"  ·  "}
        <Link href="/terms" className="underline-offset-4 transition hover:text-cyan-200 hover:underline">
          Terms
        </Link>
      </span>
    </footer>
  );
}
