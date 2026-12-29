"use client";

/**
 * login/page.tsx — Phase 3 login: Google, or an email magic link.
 *
 * Logging in turns on cloud sync: your goals, tasks, check-ins and
 * assistant name follow you across devices. Without Supabase env
 * vars this page explains that cloud sync is not set up yet, and
 * the app keeps working in local mode.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Orb from "@/components/Orb";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { useAuth } from "@/lib/useAuth";
import { useAppData } from "@/lib/useAppData";

export default function LoginPage() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { data } = useAppData();
  const assistantName = data.settings.assistantName;
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const callbackUrl = () =>
    typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined;

  async function loginWithGoogle() {
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) {
      setError(error.message);
      setBusy(false);
    }
    // On success the browser leaves for Google and returns via /auth/callback.
  }

  async function sendMagicLink() {
    const supabase = getSupabase();
    if (!supabase || !email.trim()) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: callbackUrl() },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center pt-6 text-center">
      <Orb size={110} />
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">
        Log in to <span className="text-glow">{assistantName}</span>
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">
        Your goals, tasks, check-ins and assistant name sync to your
        account, so they are with you on every device.
      </p>

      <div className="mt-7 w-full rounded-3xl border border-white/10 bg-panel p-6 text-left shadow-[0_0_40px_-16px_rgba(34,211,238,0.45)]">
        {!isSupabaseConfigured ? (
          <div className="text-sm leading-relaxed text-slate-300">
            <p className="font-medium text-amber-200">Cloud sync is not set up yet.</p>
            <p className="mt-2 text-slate-400">
              {assistantName} is running in local mode — everything works, and your data stays in
              this browser. To turn on login and sync, create a free Supabase project and add its
              URL and anon key to <code className="text-cyan-200">.env.local</code> (steps are in
              the README, Phase 3 section).
            </p>
          </div>
        ) : user ? (
          <div className="text-center text-sm text-slate-300">
            <p>
              You are logged in as <span className="font-medium text-white">{user.email}</span>.
            </p>
            <p className="mt-1 text-slate-400">Your data is syncing to your account.</p>
            <div className="mt-5 flex justify-center gap-2">
              <button
                onClick={() => router.push("/dashboard")}
                className="rounded-full border border-cyan-300/40 bg-cyan-400/15 px-5 py-2 font-medium text-cyan-100 transition hover:bg-cyan-400/25"
              >
                Go to dashboard
              </button>
              <button
                onClick={signOut}
                className="rounded-full border border-white/15 px-5 py-2 text-slate-300 transition hover:bg-white/5"
              >
                Log out
              </button>
            </div>
          </div>
        ) : sent ? (
          <div className="text-center text-sm leading-relaxed text-slate-300">
            <p className="font-medium text-cyan-100">Check your inbox ✉️</p>
            <p className="mt-2 text-slate-400">
              We sent a magic login link to <span className="text-white">{email}</span>. Open it on
              this device and you will land back here, logged in. No password needed.
            </p>
          </div>
        ) : (
          <>
            <button
              onClick={loginWithGoogle}
              disabled={busy}
              className="w-full rounded-full border border-cyan-300/40 bg-cyan-400/15 px-5 py-2.5 font-medium text-cyan-50 transition hover:bg-cyan-400/25 disabled:opacity-50"
            >
              Continue with Google
            </button>
            <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-widest text-slate-500">
              <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
            </div>
            <label className="text-xs font-medium uppercase tracking-widest text-slate-400">
              Email magic link
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMagicLink()}
              placeholder="you@example.com"
              className="mt-2 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-300/50 focus:outline-none"
            />
            <button
              onClick={sendMagicLink}
              disabled={busy || !email.trim()}
              className="mt-3 w-full rounded-full border border-white/15 px-5 py-2.5 font-medium text-slate-100 transition hover:bg-white/5 disabled:opacity-50"
            >
              Email me a login link
            </button>
            {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}
            <p className="mt-4 text-center text-xs text-slate-500">
              No password to remember. Logging in is optional — local mode keeps working without it.
            </p>
            <p className="mt-2 text-center text-xs text-slate-500">
              By continuing, you agree to our{" "}
              <Link href="/terms" className="text-cyan-200 underline-offset-4 hover:underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-cyan-200 underline-offset-4 hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          </>
        )}
      </div>
    </div>
  );
}
