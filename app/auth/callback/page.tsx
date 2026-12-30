"use client";

/**
 * auth/callback/page.tsx — Where Google / magic-link login lands.
 *
 * Supabase redirects here with a one-time code in the URL. We swap
 * it for a session, then send the user to the dashboard, where
 * SyncManager loads (or migrates) their data.
 *
 * Robustness notes:
 * - The code can only be exchanged once. React may run effects
 *   twice in development, and the Supabase client used to also
 *   auto-exchange codes from the URL — either way, a second
 *   exchange fails with a PKCE error even though login worked.
 *   So: check for an existing session first, exchange at most
 *   once, and if the exchange errors but a session exists, treat
 *   it as success.
 * - Raw auth errors are never shown. A magic link opened in a
 *   different browser than the one that requested it cannot be
 *   completed (the PKCE verifier lives in the first browser), so
 *   that case gets a plain explanation and a way back to login.
 */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Orb from "@/components/Orb";
import { getSupabase } from "@/lib/supabase";
import { saveProviderToken } from "@/lib/calendar";

/** Remove leftover PKCE verifier entries so a stale one cannot poison the next login. */
function clearStaleVerifier() {
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (key && key.includes("code-verifier")) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Storage unavailable (private mode etc.) — nothing to clean.
  }
}

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const supabase = getSupabase();
    if (!supabase) {
      router.replace("/login");
      return;
    }

    (async () => {
      // Already logged in (e.g. this page reloaded, or the code was
      // exchanged a moment ago)? Go straight to the dashboard.
      const { data: existing } = await supabase.auth.getSession();
      if (existing.session) {
        saveProviderToken(existing.session.provider_token);
        router.replace("/dashboard");
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");

      if (code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error && data.session) {
          // Google Calendar (Phase 3b): keep the short-lived Google
          // token for this tab session so the dashboard can read
          // today's events. It is never saved to the database.
          saveProviderToken(data.session.provider_token);
          router.replace("/dashboard");
          return;
        }
        // The exchange failed — but a session may still exist (the
        // code was already used by an earlier attempt that worked).
        const { data: after } = await supabase.auth.getSession();
        if (after.session) {
          saveProviderToken(after.session.provider_token);
          router.replace("/dashboard");
          return;
        }
        // Genuinely stuck: most likely the link was opened in a
        // different browser than the one that asked for it.
        clearStaleVerifier();
        setError(
          "This login link could not be completed in this browser. " +
            "If you opened it from your email app, try copying the link into the browser where you asked for it — " +
            "or just request a fresh link below."
        );
        return;
      }

      // Older magic links can arrive with tokens in the URL hash.
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      if (accessToken && refreshToken) {
        const { data, error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (!error && data.session) {
          router.replace("/dashboard");
          return;
        }
      }

      clearStaleVerifier();
      setError("No login session found. Please try logging in again.");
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
