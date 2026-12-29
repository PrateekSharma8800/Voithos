"use client";

/**
 * dashboard/page.tsx — Today at a glance.
 * - Assistant presence (the orb) + greeting + today's date
 * - Today's tasks (tick to mark done, with a small celebration)
 * - Animated progress ring (how much of today is done, in %)
 * - Streak flame (consecutive days with something completed)
 * - Active goals with mini progress bars
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Orb from "@/components/Orb";
import { useAppData } from "@/lib/useAppData";
import { addDays, prettyDate, todayISO } from "@/lib/dates";
import { demoData } from "@/lib/store";
import { useCalendar } from "@/lib/useCalendar";
import { formatEventTime } from "@/lib/calendar";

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

/** Spark colours for the tick celebration burst. */
const SPARK_COLORS = ["#22d3ee", "#2dd4bf", "#a5f3fc", "#fbbf24"];

export default function DashboardPage() {
  const { data, update, loaded } = useAppData();
  const calendar = useCalendar();
  const { assistantName, userName } = data.settings;
  const today = todayISO();

  // Which task just got ticked (drives the celebration burst).
  const [burstTaskId, setBurstTaskId] = useState<string | null>(null);
  const burstTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const todaysTasks = data.tasks.filter((t) => t.date === today);
  const doneToday = todaysTasks.filter((t) => t.status === "done").length;
  const percent = todaysTasks.length === 0 ? 0 : Math.round((doneToday / todaysTasks.length) * 100);

  // The % number counts smoothly towards its target, like a HUD readout.
  const [shownPercent, setShownPercent] = useState(0);
  useEffect(() => {
    const from = shownPercent;
    if (from === percent) return;
    const start = performance.now();
    const duration = 800;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setShownPercent(Math.round(from + (percent - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // shownPercent is read once as the starting point on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [percent]);

  const streak = calcStreak(
    new Set(data.tasks.filter((t) => t.status === "done").map((t) => t.date)),
    new Set(data.checkins.map((c) => c.date))
  );

  const activeGoals = data.goals.filter((g) => g.status === "active");
  const yesterdayCheckin = data.checkins.find((c) => c.date === addDays(today, -1));
  const nextTask = todaysTasks.find((t) => t.status !== "done");

  function toggleTask(id: string) {
    const task = data.tasks.find((t) => t.id === id);
    const becomingDone = task?.status !== "done";
    update((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === id ? { ...t, status: t.status === "done" ? "pending" : "done" } : t
      ),
    }));
    if (becomingDone) {
      // Small celebration: sparks burst out of the checkbox.
      setBurstTaskId(id);
      if (burstTimer.current) clearTimeout(burstTimer.current);
      burstTimer.current = setTimeout(() => setBurstTaskId(null), 900);
    }
  }

  function goalTitle(goalId: string): string {
    return data.goals.find((g) => g.id === goalId)?.title ?? "Goal";
  }

  function goalPercent(goalId: string): number {
    const goalTasks = data.tasks.filter((t) => t.goalId === goalId);
    if (goalTasks.length === 0) return 0;
    const done = goalTasks.filter((t) => t.status === "done").length;
    return Math.round((done / goalTasks.length) * 100);
  }

  if (!loaded) return <p className="text-slate-400">Loading…</p>;

  // Progress ring maths: circumference of a circle = 2 × π × r
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const filled = (percent / 100) * circumference;

  return (
    <div>
      {/* Assistant presence + greeting */}
      <div className="flex flex-wrap items-center gap-5 sm:gap-7">
        <Orb size={104} />
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full border border-teal-300/25 bg-teal-400/10 px-3.5 py-1 text-xs font-medium tracking-wide text-teal-200">
            <span className="status-dot h-2 w-2 rounded-full bg-teal-300" />
            {assistantName} is online
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            {greeting()}, <span className="text-gradient">{userName}</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            {prettyDate(today)} ·{" "}
            {todaysTasks.length === 0
              ? "No tasks scheduled for today"
              : percent === 100
                ? "All of today's tasks are complete"
                : `${todaysTasks.length - doneToday} of ${todaysTasks.length} tasks remaining today`}
          </p>
        </div>
      </div>


      {/* Morning briefing (Phase 3b): the day in one card */}
      <section
        className="card-hover rise-in mt-8 rounded-3xl border border-cyan-300/20 bg-gradient-to-br from-cyan-400/10 to-teal-400/[0.05] p-5"
        style={{ animationDelay: "0.03s" }}
      >
        <p className="hud-label">☀ Morning briefing</p>
        <div className="mt-3 grid gap-4 text-sm leading-relaxed text-slate-200 sm:grid-cols-2">
          <div>
            <p>
              {todaysTasks.length === 0
                ? "No tasks scheduled for today."
                : percent === 100
                  ? "All of today's tasks are done. 🎉"
                  : `${todaysTasks.length - doneToday} of ${todaysTasks.length} tasks left today.`}
              {nextTask && percent !== 100 ? ` Next up: ${nextTask.title}.` : ""}
            </p>
            <p className="mt-1.5 text-slate-400">
              {streak > 0
                ? `You are on a ${streak}-day streak. Keep it burning.`
                : "No streak yet — one ticked task lights the flame."}
            </p>
            {yesterdayCheckin && (
              <p className="mt-1.5 text-slate-400">
                Yesterday: {yesterdayCheckin.completedCount}/{yesterdayCheckin.totalCount} tasks
                done, mood {yesterdayCheckin.mood}/5.
              </p>
            )}
          </div>
          <div>
            <p className="hud-label">Calendar</p>
            {calendar.status === "loading" ? (
              <p className="mt-1.5 text-slate-400">Checking your calendar…</p>
            ) : calendar.status === "connected" ? (
              calendar.events.length === 0 ? (
                <p className="mt-1.5 text-slate-400">Nothing on your calendar today.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {calendar.events.map((event) => (
                    <li key={event.id} className="flex gap-2.5">
                      <span className="shrink-0 font-medium text-cyan-200">
                        {formatEventTime(event)}
                      </span>
                      <span className="min-w-0 truncate">{event.title}</span>
                    </li>
                  ))}
                </ul>
              )
            ) : calendar.status === "not-configured" ? (
              <p className="mt-1.5 text-slate-400">
                Calendar needs cloud sync set up first (see the README, Phase 3).
              </p>
            ) : (
              <div className="mt-1.5">
                <p className="text-slate-400">
                  {calendar.status === "expired"
                    ? "Your calendar connection expired — reconnect to see today's events."
                    : calendar.status === "error"
                      ? "Could not reach Google Calendar just now."
                      : "Connect Google Calendar and your day shows up here."}
                </p>
                <button
                  onClick={calendar.connect}
                  className="mt-2.5 rounded-full border border-cyan-300/40 bg-cyan-400/15 px-4 py-1.5 text-sm font-medium text-cyan-100 transition hover:bg-cyan-400/25"
                >
                  {calendar.status === "expired" ? "Reconnect calendar" : "Connect Google Calendar"}
                </button>
                {calendar.connectError && (
                  <p className="mt-2 text-rose-300">{calendar.connectError}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Top 3 cards: progress, streak, active goals */}
      <div className="mt-9 grid gap-4 sm:grid-cols-3">
        <div
          className="card-hover rise-in flex items-center gap-4 rounded-3xl border border-white/10 bg-panel p-5"
          style={{ animationDelay: "0.05s" }}
        >
          <div className="relative shrink-0">
            <svg width="100" height="100" viewBox="0 0 100 100" className="-rotate-90">
              <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="9" />
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="url(#ringGradient)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${filled} ${circumference}`}
                className="progress-ring-arc"
              />
              <defs>
                <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#67e8f9" />
                  <stop offset="55%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#2dd4bf" />
                </linearGradient>
              </defs>
            </svg>
            <p className="absolute inset-0 grid place-items-center text-xl font-bold text-cyan-100">
              {shownPercent}%
            </p>
          </div>
          <div>
            <p className="hud-label">Today</p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              {doneToday}/{todaysTasks.length} tasks done
            </p>
            <p className="text-xs text-slate-500">
              {percent === 100 ? "Mission complete ✓" : "Keep going"}
            </p>
          </div>
        </div>

        <div
          className="card-hover rise-in rounded-3xl border border-white/10 bg-panel p-5"
          style={{ animationDelay: "0.13s" }}
        >
          <p className="text-4xl font-bold">
            <span className={streak > 0 ? "flame" : "flame-dim"}>🔥</span>{" "}
            <span className={streak > 0 ? "text-orange-200 [text-shadow:0_0_22px_rgba(251,146,60,0.55)]" : ""}>
              {streak}
            </span>
          </p>
          <p className="hud-label mt-2.5">Day streak</p>
          <p className="mt-1 text-xs text-slate-500">
            {streak === 0
              ? "Tick one task to light the flame"
              : streak === 1
                ? "The flame is lit — come back tomorrow"
                : "Keep it burning"}
          </p>
        </div>

        <div
          className="card-hover rise-in rounded-3xl border border-white/10 bg-panel p-5"
          style={{ animationDelay: "0.21s" }}
        >
          <p className="text-4xl font-bold text-cyan-100 [text-shadow:0_0_22px_rgba(34,211,238,0.5)]">
            {activeGoals.length}
          </p>
          <p className="hud-label mt-2.5">Active goals</p>
          <Link
            href="/goals"
            className="mt-1 inline-block text-xs text-glow transition hover:[text-shadow:0_0_14px_rgba(34,211,238,0.9)]"
          >
            View goals →
          </Link>
        </div>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_300px]">
        {/* Today's tasks */}
        <section>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-semibold">Today's tasks</h2>
            {todaysTasks.length > 0 && (
              <p className="hud-label">
                {doneToday}/{todaysTasks.length} complete
              </p>
            )}
          </div>

          {data.goals.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-dashed border-cyan-300/25 bg-panel p-8 text-center">
              <div className="flex justify-center">
                <Orb size={84} />
              </div>
              <p className="mt-6 text-slate-300">
                No goals yet. Create your first goal and {assistantName} will generate its daily tasks.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link
                  href="/goals"
                  className="rounded-full bg-glow px-5 py-2.5 font-semibold text-ink"
                >
                  Create a goal
                </Link>
                <button
                  onClick={() => update((d) => demoData(d.settings))}
                  className="rounded-full border border-cyan-200/25 px-5 py-2.5 font-semibold transition hover:border-cyan-300/50 hover:bg-cyan-400/10 hover:shadow-glow"
                >
                  Load demo data
                </button>
              </div>
            </div>
          ) : todaysTasks.length === 0 ? (
            <p className="mt-4 rounded-3xl border border-white/10 bg-panel p-5 text-slate-300">
              No tasks scheduled for today. Create a new goal on the Goals page, or check back tomorrow.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {todaysTasks.map((task, i) => {
                const done = task.status === "done";
                return (
                  <li
                    key={task.id}
                    className={`task-row rise-in flex items-start gap-3.5 rounded-3xl border border-white/10 bg-panel p-4 ${
                      done ? "task-done" : ""
                    }`}
                    style={{ animationDelay: `${0.08 + i * 0.07}s` }}
                  >
                    <span className="relative mt-0.5 shrink-0">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => toggleTask(task.id)}
                        className="task-check h-6 w-6 cursor-pointer"
                        aria-label="Mark task as done"
                      />
                      {burstTaskId === task.id && (
                        <span className="burst" aria-hidden="true">
                          {Array.from({ length: 10 }).map((_, spark) => (
                            <span
                              key={spark}
                              className="spark"
                              style={
                                {
                                  "--angle": `${spark * 36}deg`,
                                  "--spark-color": SPARK_COLORS[spark % SPARK_COLORS.length],
                                } as React.CSSProperties
                              }
                            />
                          ))}
                        </span>
                      )}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={
                          done
                            ? "text-slate-500 line-through decoration-teal-300/60"
                            : "text-slate-100"
                        }
                      >
                        {task.title}
                      </p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="rounded-full border border-cyan-300/20 bg-cyan-400/10 px-2.5 py-0.5 font-medium text-cyan-200">
                          {goalTitle(task.goalId)}
                        </span>
                        <span>~{task.estimatedMinutes} minutes</span>
                        {done && <span className="font-medium text-teal-300">Done ✓</span>}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {todaysTasks.length > 0 && percent === 100 && (
            <p className="banner-glow mt-6 rounded-3xl border border-teal-300/35 bg-teal-400/10 p-5 text-center font-medium text-teal-200">
              🎉 Everything for today is done. Don't forget your evening check-in. ✓
            </p>
          )}
        </section>

        {/* Active goals summary */}
        {activeGoals.length > 0 && (
          <aside
            className="card-hover rise-in rounded-3xl border border-white/10 bg-panel p-5"
            style={{ animationDelay: "0.25s" }}
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-semibold">Goals in progress</h2>
              <Link href="/goals" className="text-xs text-glow hover:underline">
                Manage →
              </Link>
            </div>
            <ul className="mt-4 space-y-5">
              {activeGoals.map((goal) => {
                const pct = goalPercent(goal.id);
                return (
                  <li key={goal.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="min-w-0 truncate text-sm font-medium text-slate-100">
                        {goal.title}
                      </p>
                      <p className="shrink-0 text-xs font-semibold text-cyan-200">{pct}%</p>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800/80">
                      <div className="progress-fill h-full rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {goal.dailyMinutes} minutes/day · until {prettyDate(goal.deadline)}
                    </p>
                  </li>
                );
              })}
            </ul>
            <Link
              href="/checkin"
              className="mt-6 block rounded-2xl border border-cyan-300/20 bg-cyan-400/[0.07] px-4 py-3 text-center text-sm font-medium text-cyan-100 transition hover:border-cyan-300/45 hover:bg-cyan-400/15 hover:shadow-glow"
            >
              ☾ Evening check-in
            </Link>
          </aside>
        )}
      </div>
    </div>
  );
}
