"use client";

/**
 * auth/callback/page.tsx — Where Google / magic-link login lands.
 *
 * Supabase redirects here with a one-time code in the URL. We swap
 * it for a session, then send the user to the dashboard, where
 * SyncManager loads (or migrates) their data.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Orb from "@/components/Orb";
import { getSupabase } from "@/lib/supabase";
import { saveProviderToken } from "@/lib/calendar";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      router.replace("/login");
      return;
    }
    const code = new URLSearchParams(window.location.search).get("code");
    (async () => {
      if (code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          setError(error.message);
          return;
        }
        // Google Calendar (Phase 3b): keep the short-lived Google
        // token for this tab session so the dashboard can read
        // today's events. It is never saved to the database.
        saveProviderToken(data.session?.provider_token);
      } else {
        // Magic links can also arrive with tokens in the URL hash,
        // which the client picks up automatically; just confirm a session.
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          setError("No login session found. Please try logging in again.");
          return;
        }
      }
      router.replace("/dashboard");
    })();
  }, [router]);

  return (
    <div className="flex flex-col items-center pt-16 text-center">
      <Orb size={90} />
      {error ? (
        <>
          <p className="mt-5 max-w-sm text-sm text-rose-300">{error}</p>
          <button
            onClick={() => router.replace("/login")}
            className="mt-4 rounded-full border border-white/15 px-5 py-2 text-sm text-slate-200 transition hover:bg-white/5"
          >
            Back to login
          </button>
        </>
      ) : (
        <p className="mt-5 text-sm text-slate-400">Logging you in…</p>
      )}
    </div>
  );
}
