"use client";

/**
 * settings/page.tsx — "Make it yours".
 *
 * Voithos is the product; the assistant is yours. Here you choose
 * your assistant's name and the name it greets you by. Both are
 * saved in localStorage (inside the same app data), and every
 * page — nav, landing, dashboard, check-in, footer — uses them.
 */

import { useEffect, useState } from "react";
import Orb from "@/components/Orb";
import { useAppData } from "@/lib/useAppData";
import { DEFAULT_SETTINGS } from "@/lib/types";
import { todayISO } from "@/lib/dates";

const MAX_NAME_LENGTH = 30;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function SettingsPage() {
  const { data, update, loaded } = useAppData();

  // Form state — filled from the saved settings once they load.
  const [assistantName, setAssistantName] = useState("");
  const [userName, setUserName] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (loaded) {
      setAssistantName(data.settings.assistantName);
      setUserName(data.settings.userName);
    }
    // Only run when loading finishes — not on every data change,
    // or typing in the form would keep getting overwritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const today = todayISO();
  const taskCount = data.tasks.filter((t) => t.date === today).length;

  // Live preview uses what you are typing, with defaults as fallback.
  const previewAssistant = assistantName.trim() || DEFAULT_SETTINGS.assistantName;
  const previewUser = userName.trim() || DEFAULT_SETTINGS.userName;

  function save(e: React.FormEvent) {
    e.preventDefault();
    const cleanAssistant = assistantName.trim();
    const cleanUser = userName.trim();
    if (!cleanAssistant || !cleanUser) {
      setError("Both names are needed — neither can be empty.");
      setSaved(false);
      return;
    }
    if (cleanAssistant.length > MAX_NAME_LENGTH || cleanUser.length > MAX_NAME_LENGTH) {
      setError(`Keep each name to ${MAX_NAME_LENGTH} characters or fewer.`);
      setSaved(false);
      return;
    }
    setError("");
    update((d) => ({
      ...d,
      settings: { assistantName: cleanAssistant, userName: cleanUser },
    }));
    setSaved(true);
  }

  function reset() {
    setAssistantName(DEFAULT_SETTINGS.assistantName);
    setUserName(DEFAULT_SETTINGS.userName);
    setError("");
    update((d) => ({ ...d, settings: { ...DEFAULT_SETTINGS } }));
    setSaved(true);
  }

  if (!loaded) return <p className="text-slate-400">Loading…</p>;

  return (
    <div className="mx-auto max-w-2xl">
      <p className="hud-label">Personalization</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Make it yours</h1>
      <p className="mt-1 text-sm text-slate-400">
        Name your assistant whatever you like, and tell it your name. It will
        use both everywhere — the nav, the dashboard greeting, the evening
        review. Your choices are saved in this browser.
      </p>

      <form
        onSubmit={save}
        className="rise-in mt-8 rounded-3xl border border-white/10 bg-panel p-6"
      >
        <label className="block text-sm text-slate-300">
          Your assistant's name
          <input
            value={assistantName}
            onChange={(e) => {
              setAssistantName(e.target.value);
              setSaved(false);
            }}
            maxLength={MAX_NAME_LENGTH}
            placeholder="e.g. Voithos, Mehak, Nova…"
            className="mt-1 w-full rounded-2xl border border-white/10 bg-ink/80 px-4 py-3 text-slate-100 outline-none focus:border-glow/60"
          />
        </label>

        <label className="mt-4 block text-sm text-slate-300">
          Your name
          <input
            value={userName}
            onChange={(e) => {
              setUserName(e.target.value);
              setSaved(false);
            }}
            maxLength={MAX_NAME_LENGTH}
            placeholder="How should your assistant greet you?"
            className="mt-1 w-full rounded-2xl border border-white/10 bg-ink/80 px-4 py-3 text-slate-100 outline-none focus:border-glow/60"
          />
        </label>

        {/* Live preview — this is how it will actually sound */}
        <div className="mt-6 flex items-center gap-5 rounded-3xl border border-cyan-300/25 bg-gradient-to-br from-cyan-400/10 to-teal-400/[0.06] p-5">
          <Orb size={72} />
          <div className="min-w-0">
            <p className="hud-label">Preview</p>
            <p className="mt-1.5 leading-relaxed text-slate-100">
            {greeting()}, {previewUser}. {previewAssistant} has {taskCount}{" "}
              {taskCount === 1 ? "task" : "tasks"} for you today.
            </p>
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        {saved && !error && (
          <p className="mt-3 text-sm text-glow">
            Saved ✓ — say hello to {previewAssistant}.
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="submit"
            className="rounded-full bg-glow px-7 py-3 font-semibold text-ink"
          >
            Save names
          </button>
          <button
            type="button"
            onClick={reset}
            className="rounded-full border border-cyan-200/25 px-7 py-3 font-semibold text-slate-100 transition hover:border-cyan-300/50 hover:bg-cyan-400/10 hover:shadow-glow"
          >
            Reset to Voithos
          </button>
        </div>
      </form>

      <p className="mt-6 text-xs text-slate-500">
        Voithos remains the name of the product — the assistant inside it is
        yours to name. In Phase 2, the chat persona will introduce itself by
        the name you choose here.
      </p>
    </div>
  );
}
