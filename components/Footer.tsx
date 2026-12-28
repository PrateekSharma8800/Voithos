"use client";

/**
 * Footer.tsx — The small line at the bottom of every page.
 * It is a client component because it shows the name the user
 * gave their assistant in Settings (default: Voithos).
 */

import { useAppData } from "@/lib/useAppData";

export default function Footer() {
  const { data } = useAppData();

  return (
    <footer className="mx-auto max-w-5xl px-4 pb-10 pt-6 text-center text-xs tracking-wide text-slate-500">
      {data.settings.assistantName} · Phase 1 (local-first) · Your data stays in your browser
    </footer>
  );
}
