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
      <h1 className="text-3xl font-bold">Make it yours</h1>
      <p className="mt-1 text-sm text-slate-400">
        Name your assistant whatever you like, and tell it your name. It will
        use both everywhere — the nav, the dashboard greeting, the evening
        review. Your choices are saved in this browser.
      </p>

      <form
        onSubmit={save}
        className="mt-8 rounded-2xl border border-white/10 bg-panel p-5"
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
            placeholder="e.g. Voithos, Mehak, Jarvis…"
            className="mt-1 w-full rounded-xl border border-white/10 bg-ink px-4 py-2.5 text-slate-100 outline-none focus:border-glow/60"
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
            className="mt-1 w-full rounded-xl border border-white/10 bg-ink px-4 py-2.5 text-slate-100 outline-none focus:border-glow/60"
          />
        </label>

        {/* Live preview — this is how it will actually sound */}
        <div className="mt-6 rounded-2xl border border-glow/30 bg-glow/10 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-glow">
            Preview
          </p>
          <p className="mt-1 text-slate-100">
            {greeting()}, {previewUser}. {previewAssistant} has {taskCount}{" "}
            {taskCount === 1 ? "task" : "tasks"} for you today.
          </p>
        </div>

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        {saved && !error && (
          <p className="mt-3 text-sm text-glow">
            Saved ✓ — say hello to {previewAssistant}.
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="submit"
            className="rounded-full bg-glow px-6 py-2.5 font-semibold text-ink transition hover:brightness-110"
          >
            Save names
          </button>
          <button
            type="button"
            onClick={reset}
            className="rounded-full border border-white/15 px-6 py-2.5 font-semibold text-slate-100 transition hover:bg-white/5"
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
