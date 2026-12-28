"use client";

/**
 * dashboard/page.tsx — Today at a glance.
 * - Greeting based on the time of day + today's date
 * - Today's tasks (tick to mark done)
 * - Progress ring (how much of today is done, in %)
 * - Streak (consecutive days with something completed)
 */

import Link from "next/link";
import { useAppData } from "@/lib/useAppData";
import { addDays, prettyDate, todayISO } from "@/lib/dates";
import { demoData } from "@/lib/store";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Streak: count backwards from today (or yesterday) while every
 *  day has at least one completed task or one check-in. */
function calcStreak(doneDates: Set<string>, checkinDates: Set<string>): number {
  let streak = 0;
  let cursor = todayISO();
  // If nothing has happened today yet, start counting from yesterday,
  // so the streak does not show 0 first thing in the morning.
  if (!doneDates.has(cursor) && !checkinDates.has(cursor)) {
    cursor = addDays(cursor, -1);
  }
  while (doneDates.has(cursor) || checkinDates.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export default function DashboardPage() {
  const { data, update, loaded } = useAppData();
  const { assistantName, userName } = data.settings;
  const today = todayISO();

  const todaysTasks = data.tasks.filter((t) => t.date === today);
  const doneToday = todaysTasks.filter((t) => t.status === "done").length;
  const percent = todaysTasks.length === 0 ? 0 : Math.round((doneToday / todaysTasks.length) * 100);

  const streak = calcStreak(
    new Set(data.tasks.filter((t) => t.status === "done").map((t) => t.date)),
    new Set(data.checkins.map((c) => c.date))
  );

  function toggleTask(id: string) {
    update((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === id ? { ...t, status: t.status === "done" ? "pending" : "done" } : t
      ),
    }));
  }

  function goalTitle(goalId: string): string {
    return data.goals.find((g) => g.id === goalId)?.title ?? "Goal";
  }

  if (!loaded) return <p className="text-slate-400">Loading…</p>;

  // Progress ring maths: circumference of a circle = 2 × π × r
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const filled = (percent / 100) * circumference;

  return (
    <div>
      <h1 className="text-3xl font-bold">
        {greeting()}, <span className="text-glow">{userName}</span>
      </h1>
      <p className="mt-1 text-sm text-slate-400">{prettyDate(today)}</p>

      {/* Top 3 cards: progress, streak, active goals */}
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-panel p-5">
          <svg width="100" height="100" viewBox="0 0 100 100" className="-rotate-90">
            <circle cx="50" cy="50" r={radius} fill="none" stroke="#1e293b" strokeWidth="9" />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="#22d3ee"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${filled} ${circumference}`}
            />
          </svg>
          <div>
            <p className="text-3xl font-bold">{percent}%</p>
            <p className="text-sm text-slate-400">
              today's progress
              <br />
              {doneToday}/{todaysTasks.length} tasks done
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-panel p-5">
          <p className="text-3xl font-bold">🔥 {streak}</p>
          <p className="mt-1 text-sm text-slate-400">day streak</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-panel p-5">
          <p className="text-3xl font-bold">{data.goals.filter((g) => g.status === "active").length}</p>
          <p className="mt-1 text-sm text-slate-400">active goals</p>
          <Link href="/goals" className="mt-2 inline-block text-sm text-glow hover:underline">
            View goals →
          </Link>
        </div>
      </div>

      {/* Today's tasks */}
      <h2 className="mt-10 text-xl font-semibold">Today's tasks</h2>

      {data.goals.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-white/15 bg-panel p-6 text-center">
          <p className="text-slate-300">
            No goals yet. Create your first goal and {assistantName} will generate its daily tasks.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link
              href="/goals"
              className="rounded-full bg-glow px-5 py-2.5 font-semibold text-ink hover:brightness-110"
            >
              Create a goal
            </Link>
            <button
              onClick={() => update((d) => demoData(d.settings))}
              className="rounded-full border border-white/15 px-5 py-2.5 font-semibold hover:bg-white/5"
            >
              Load demo data
            </button>
          </div>
        </div>
      ) : todaysTasks.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-white/10 bg-panel p-5 text-slate-300">
          No tasks scheduled for today. Create a new goal on the Goals page, or check back tomorrow.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {todaysTasks.map((task) => {
            const done = task.status === "done";
            return (
              <li
                key={task.id}
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-panel p-4"
              >
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() => toggleTask(task.id)}
                  className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-cyan-400"
                  aria-label="Mark task as done"
                />
                <div>
                  <p className={done ? "text-slate-500 line-through" : "text-slate-100"}>
                    {task.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {goalTitle(task.goalId)} · ~{task.estimatedMinutes} minutes
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {todaysTasks.length > 0 && percent === 100 && (
        <p className="mt-6 rounded-2xl border border-glow/30 bg-glow/10 p-4 text-center text-glow">
          Everything for today is done. Don't forget your evening check-in. ✓
        </p>
      )}
    </div>
  );
}
