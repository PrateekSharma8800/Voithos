"use client";

/**
 * checkin/page.tsx — The evening daily check-in.
 * Say how the day went and pick a mood (1-5); your assistant gives feedback.
 * There is one check-in per day — submitting again updates
 * the existing one.
 *
 * The whole page re-themes around the mood you pick: each mood
 * has its own accent colour, and the ambient glow, buttons, and
 * review card shift to match — cool and calm when energy is low,
 * warm and bright when it is high.
 */

import { useState } from "react";
import { useAppData } from "@/lib/useAppData";
import { Checkin, uid } from "@/lib/types";
import { checkinFeedback } from "@/lib/plan";
import { prettyDate, todayISO } from "@/lib/dates";

const MOODS = [
  { value: 1, label: "😞 Very low", accent: "#818cf8", glow: "rgba(129, 140, 248, 0.22)" },
  { value: 2, label: "😐 Low", accent: "#38bdf8", glow: "rgba(56, 189, 248, 0.2)" },
  { value: 3, label: "🙂 Okay", accent: "#22d3ee", glow: "rgba(34, 211, 238, 0.22)" },
  { value: 4, label: "😊 Good", accent: "#2dd4bf", glow: "rgba(45, 212, 191, 0.24)" },
  { value: 5, label: "🔥 Full energy", accent: "#f59e0b", glow: "rgba(245, 158, 11, 0.26)" },
];

export default function CheckinPage() {
  const { data, update, loaded } = useAppData();
  const { assistantName } = data.settings;
  const [note, setNote] = useState("");
  const [mood, setMood] = useState(3);
  const [justSaved, setJustSaved] = useState<Checkin | null>(null);

  const today = todayISO();
  const todaysTasks = data.tasks.filter((t) => t.date === today);
  const doneToday = todaysTasks.filter((t) => t.status === "done").length;
  const existingToday = data.checkins.find((c) => c.date === today);

  // The selected mood drives the page's accent colour.
  const moodTheme = MOODS.find((m) => m.value === mood) ?? MOODS[2];

  function submitCheckin(e: React.FormEvent) {
    e.preventDefault();
    const checkin: Checkin = {
      id: existingToday?.id ?? uid(),
      date: today,
      completedCount: doneToday,
      totalCount: todaysTasks.length,
      note: note.trim(),
      mood,
      // Phase 1: rule-based feedback. An AI review replaces this in Phase 2.
      feedback: checkinFeedback(doneToday, todaysTasks.length, mood),
    };
    update((d) => ({
      ...d,
      checkins: [...d.checkins.filter((c) => c.date !== today), checkin],
    }));
    setJustSaved(checkin);
    setNote("");
  }

  if (!loaded) return <p className="text-slate-400">Loading…</p>;

  const history = [...data.checkins].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div className="relative">
      {/* Ambient glow that shifts colour with the selected mood */}
      <div
        className="mood-glow"
        style={{ "--mood-glow": moodTheme.glow } as React.CSSProperties}
        aria-hidden="true"
      />

      <p className="hud-label">Daily review</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Evening Check-in</h1>
      <p className="mt-1.5 text-sm text-slate-400">{prettyDate(today)}</p>

      <div
        className="mt-7 rounded-3xl border bg-panel p-6 transition-colors duration-700"
        style={{ borderColor: `${moodTheme.accent}55` }}
      >
        <p className="text-slate-200">
          Today you completed{" "}
          <span
            className="font-semibold transition-colors duration-500"
            style={{ color: moodTheme.accent }}
          >
            {doneToday}/{todaysTasks.length}
          </span>{" "}
          tasks.
          {existingToday && !justSaved && (
            <span className="text-slate-400"> Today's check-in is already saved — you can update it below.</span>
          )}
        </p>

        <form onSubmit={submitCheckin} className="mt-6">
          <p className="text-sm text-slate-300">How was your mood / energy today?</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {MOODS.map((m) => {
              const selected = mood === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMood(m.value)}
                  aria-pressed={selected}
                  className={`mood-btn rounded-full px-4 py-2.5 text-sm ${
                    selected
                      ? "font-semibold text-ink"
                      : "border border-white/15 text-slate-200 hover:border-white/35 hover:bg-white/5"
                  }`}
                  style={
                    selected
                      ? {
                          background: `linear-gradient(120deg, ${m.accent}, ${m.accent}cc)`,
                          boxShadow: `0 0 24px ${m.glow}, 0 10px 26px -12px ${m.accent}`,
                        }
                      : undefined
                  }
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <label className="mt-6 block text-sm text-slate-300">
            Anything you want to note about today? (optional)
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="e.g. Class ran long today, so the task slipped…"
              className="mt-2 w-full rounded-2xl border border-white/10 bg-ink/80 px-4 py-3 text-slate-100 outline-none"
              style={{ caretColor: moodTheme.accent }}
            />
          </label>

          <button
            type="submit"
            className="mt-6 rounded-full px-7 py-3 font-semibold text-ink transition duration-500 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:scale-[0.98]"
            style={{
              background: `linear-gradient(120deg, ${moodTheme.accent}, ${moodTheme.accent}bb)`,
              boxShadow: `0 0 22px ${moodTheme.glow}, 0 12px 30px -12px ${moodTheme.accent}`,
            }}
          >
            Save check-in
          </button>
        </form>

        {justSaved && (
          <div
            className="banner-glow mt-7 rounded-3xl border p-5 transition-colors duration-700"
            style={{
              borderColor: `${moodTheme.accent}66`,
              background: `linear-gradient(150deg, ${moodTheme.glow}, rgba(9, 17, 34, 0.6))`,
            }}
          >
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em] transition-colors duration-500"
              style={{ color: moodTheme.accent }}
            >
              {assistantName} review
            </p>
            <p className="mt-2 leading-relaxed text-slate-100">{justSaved.feedback}</p>
          </div>
        )}
      </div>

      {/* Past check-ins */}
      {history.length > 0 && (
        <>
          <h2 className="mt-12 text-xl font-semibold">Past check-ins</h2>
          <ul className="mt-4 space-y-3">
            {history.map((c, i) => {
              const pastMood = MOODS.find((m) => m.value === c.mood);
              return (
                <li
                  key={c.id}
                  className="card-hover rise-in rounded-3xl border border-white/10 bg-panel p-5"
                  style={{ animationDelay: `${i * 0.06}s` }}
                >
                  <p className="flex flex-wrap items-center gap-2.5 text-sm font-semibold text-slate-100">
                    {prettyDate(c.date)}
                    <span className="font-normal text-slate-400">
                      · {c.completedCount}/{c.totalCount} tasks
                    </span>
                    <span
                      className="rounded-full border px-2.5 py-0.5 text-xs font-medium"
                      style={{
                        borderColor: `${pastMood?.accent ?? "#22d3ee"}55`,
                        color: pastMood?.accent ?? "#22d3ee",
                        background: pastMood?.glow ?? "rgba(34,211,238,0.15)",
                      }}
                    >
                      {pastMood?.label ?? `mood ${c.mood}/5`}
                    </span>
                  </p>
                  {c.note && <p className="mt-2 text-sm text-slate-300">“{c.note}”</p>}
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{c.feedback}</p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
