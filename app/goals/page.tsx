"use client";

/**
 * goals/page.tsx — The goals list plus the form to create a new goal.
 * As soon as a goal is created, lib/plan.ts generates its daily
 * tasks, which then appear day by day on the dashboard.
 */

import { useState } from "react";
import { useAppData } from "@/lib/useAppData";
import { Goal, uid } from "@/lib/types";
import { generateTasks } from "@/lib/plan";
import { addDays, daysBetween, prettyDate, todayISO } from "@/lib/dates";

export default function GoalsPage() {
  const { data, update, loaded } = useAppData();
  const { assistantName } = data.settings;

  // Form state
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState(addDays(todayISO(), 30));
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [error, setError] = useState("");

  function createGoal(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) {
      setError("Please write a slightly longer goal title, e.g. \"Learn React in 30 days\".");
      return;
    }
    if (daysBetween(todayISO(), deadline) < 0) {
      setError("The deadline cannot be in the past.");
      return;
    }
    setError("");

    const goal: Goal = {
      id: uid(),
      title: title.trim(),
      deadline,
      dailyMinutes,
      status: "active",
      createdAt: new Date().toISOString(),
    };
    // This is where the Gemini API will generate the plan in Phase 2
    const tasks = generateTasks(goal);

    update((d) => ({ ...d, goals: [...d.goals, goal], tasks: [...d.tasks, ...tasks] }));
    setTitle("");
  }

  function deleteGoal(id: string) {
    if (!window.confirm("Delete this goal and all of its tasks?")) return;
    update((d) => ({
      ...d,
      goals: d.goals.filter((g) => g.id !== id),
      tasks: d.tasks.filter((t) => t.goalId !== id),
    }));
  }

  if (!loaded) return <p className="text-slate-400">Loading…</p>;

  return (
    <div>
      <p className="hud-label">Mission control</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Your Goals</h1>
      <p className="mt-1 text-sm text-slate-400">
        Tell {assistantName} your goal, and it breaks it into daily tasks.
      </p>

      {/* New goal form */}
      <form
        onSubmit={createGoal}
        className="rise-in mt-8 rounded-3xl border border-white/10 bg-panel p-6"
      >
        <h2 className="font-semibold text-glow">Create a new goal</h2>

        <label className="mt-4 block text-sm text-slate-300">
          What is your goal?
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Learn React in 30 days"
            className="mt-1 w-full rounded-2xl border border-white/10 bg-ink/80 px-4 py-3 text-slate-100 outline-none focus:border-glow/60"
          />
        </label>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-slate-300">
            Deadline
            <input
              type="date"
              value={deadline}
              min={todayISO()}
              onChange={(e) => setDeadline(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-white/10 bg-ink/80 px-4 py-3 text-slate-100 outline-none focus:border-glow/60 [color-scheme:dark]"
            />
          </label>

          <label className="block text-sm text-slate-300">
            Minutes per day?
            <select
              value={dailyMinutes}
              onChange={(e) => setDailyMinutes(Number(e.target.value))}
              className="mt-1 w-full rounded-2xl border border-white/10 bg-ink/80 px-4 py-3 text-slate-100 outline-none focus:border-glow/60"
            >
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>1 hour</option>
              <option value={90}>1.5 hours</option>
              <option value={120}>2 hours</option>
            </select>
          </label>
        </div>

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          className="mt-6 rounded-full bg-glow px-7 py-3 font-semibold text-ink"
        >
          Create goal + generate plan
        </button>
      </form>

      {/* Goals list */}
      <h2 className="mt-12 text-xl font-semibold">
        Active goals ({data.goals.length})
      </h2>

      {data.goals.length === 0 ? (
        <p className="mt-4 rounded-3xl border border-dashed border-cyan-300/25 bg-panel p-8 text-center text-slate-300">
          No goals yet. Fill in the form above and your first plan will be generated.
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {data.goals.map((goal, i) => {
            const goalTasks = data.tasks.filter((t) => t.goalId === goal.id);
            const done = goalTasks.filter((t) => t.status === "done").length;
            const percent =
              goalTasks.length === 0 ? 0 : Math.round((done / goalTasks.length) * 100);
            const daysLeft = daysBetween(todayISO(), goal.deadline);

            return (
              <li key={goal.id} className="card-hover rise-in rounded-3xl border border-white/10 bg-panel p-6" style={{ animationDelay: `${i * 0.07}s` }}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-50">{goal.title}</h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Deadline: {prettyDate(goal.deadline)} ·{" "}
                      {daysLeft >= 0 ? `${daysLeft} days left` : "deadline passed"} ·{" "}
                      {goal.dailyMinutes} minutes/day
                    </p>
                  </div>
                  <button
                    onClick={() => deleteGoal(goal.id)}
                    className="shrink-0 rounded-full border border-white/10 px-3.5 py-1.5 text-xs text-slate-300 transition hover:border-red-400/60 hover:bg-red-400/10 hover:text-red-300"
                  >
                    Delete
                  </button>
                </div>

                {/* Progress bar */}
                <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-800/80">
                  <div
                    className="progress-fill h-full rounded-full"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  {done}/{goalTasks.length} tasks done · {percent}% complete
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
