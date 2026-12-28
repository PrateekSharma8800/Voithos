"use client";

/**
 * checkin/page.tsx — The evening daily check-in.
 * Say how the day went and pick a mood (1-5); your assistant gives feedback.
 * There is one check-in per day — submitting again updates
 * the existing one.
 */

import { useState } from "react";
import { useAppData } from "@/lib/useAppData";
import { Checkin, uid } from "@/lib/types";
import { checkinFeedback } from "@/lib/plan";
import { prettyDate, todayISO } from "@/lib/dates";

const MOODS = [
  { value: 1, label: "😞 Very low" },
  { value: 2, label: "😐 Low" },
  { value: 3, label: "🙂 Okay" },
  { value: 4, label: "😊 Good" },
  { value: 5, label: "🔥 Full energy" },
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
    <div>
      <h1 className="text-3xl font-bold">Evening Check-in</h1>
      <p className="mt-1 text-sm text-slate-400">{prettyDate(today)}</p>

      <div className="mt-6 rounded-2xl border border-white/10 bg-panel p-5">
        <p className="text-slate-200">
          Today you completed <span className="font-semibold text-glow">{doneToday}/{todaysTasks.length}</span>{" "}
          tasks.
          {existingToday && !justSaved && (
            <span className="text-slate-400"> Today's check-in is already saved — you can update it below.</span>
          )}
        </p>

        <form onSubmit={submitCheckin} className="mt-5">
          <p className="text-sm text-slate-300">How was your mood / energy today?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {MOODS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setMood(m.value)}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  mood === m.value
                    ? "bg-glow font-semibold text-ink"
                    : "border border-white/15 text-slate-200 hover:bg-white/5"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <label className="mt-5 block text-sm text-slate-300">
            Anything you want to note about today? (optional)
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="e.g. Class ran long today, so the task slipped…"
              className="mt-1 w-full rounded-xl border border-white/10 bg-ink px-4 py-2.5 text-slate-100 outline-none focus:border-glow/60"
            />
          </label>

          <button
            type="submit"
            className="mt-5 rounded-full bg-glow px-6 py-2.5 font-semibold text-ink transition hover:brightness-110"
          >
            Save check-in
          </button>
        </form>

        {justSaved && (
          <div className="mt-6 rounded-2xl border border-glow/30 bg-glow/10 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-glow">
              {assistantName} review
            </p>
            <p className="mt-1 text-slate-100">{justSaved.feedback}</p>
          </div>
        )}
      </div>

      {/* Past check-ins */}
      {history.length > 0 && (
        <>
          <h2 className="mt-10 text-xl font-semibold">Past check-ins</h2>
          <ul className="mt-4 space-y-3">
            {history.map((c) => (
              <li key={c.id} className="rounded-2xl border border-white/10 bg-panel p-4">
                <p className="text-sm font-semibold text-slate-100">
                  {prettyDate(c.date)}{" "}
                  <span className="font-normal text-slate-400">
                    · {c.completedCount}/{c.totalCount} tasks · mood {c.mood}/5
                  </span>
                </p>
                {c.note && <p className="mt-1 text-sm text-slate-300">“{c.note}”</p>}
                <p className="mt-1 text-sm text-slate-400">{c.feedback}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
