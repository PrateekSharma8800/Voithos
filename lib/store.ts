/**
 * store.ts — Where data is saved and loaded.
 *
 * Phase 1 is LOCAL-FIRST: no server, no login. All data is saved
 * as JSON in the browser's localStorage under one key
 * ("voithos-data-v1").
 *
 * In Phase 2 only the code inside this file changes — loadData /
 * saveData will talk to Supabase instead. The pages will not even
 * notice. This is called "separation of concerns", and it is a
 * great point to mention in interviews.
 */

import { AppData, DEFAULT_SETTINGS, EMPTY_DATA, Settings, uid } from "./types";
import { addDays, todayISO } from "./dates";
import { checkinFeedback, generateTasks } from "./plan";

const STORAGE_KEY = "voithos-data-v1";

/**
 * Event fired whenever data is saved, so every part of the UI
 * (nav bar, footer, pages) can refresh — for example, the nav
 * shows the new assistant name right after you save in Settings.
 */
export const DATA_CHANGED_EVENT = "voithos-data-changed";

/**
 * Clean up settings from saved data. Data saved before the Settings
 * page existed has no settings at all — in that case (or if a name
 * is empty/not a string) we fall back to the defaults, so old data
 * loads fine with nothing lost. This is a small "migration".
 */
function cleanSettings(raw: unknown): Settings {
  const s = (raw ?? {}) as Partial<Settings>;
  const clean = (value: unknown, fallback: string) =>
    typeof value === "string" && value.trim() ? value.trim().slice(0, 30) : fallback;
  return {
    assistantName: clean(s.assistantName, DEFAULT_SETTINGS.assistantName),
    userName: clean(s.userName, DEFAULT_SETTINGS.userName),
    reminderEnabled: s.reminderEnabled === true,
    reminderTime:
      typeof s.reminderTime === "string" && /^\d{2}:\d{2}$/.test(s.reminderTime)
        ? s.reminderTime
        : DEFAULT_SETTINGS.reminderTime,
    timezone:
      typeof s.timezone === "string" && s.timezone.trim()
        ? s.timezone.trim().slice(0, 60)
        : DEFAULT_SETTINGS.timezone,
  };
}

/** Read data from localStorage. If missing or corrupted, return empty data. */
export function loadData(): AppData {
  if (typeof window === "undefined") return EMPTY_DATA; // does not run on the server
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_DATA;
    const parsed = JSON.parse(raw);
    // Light safety check — is the shape correct?
    if (!Array.isArray(parsed.goals) || !Array.isArray(parsed.tasks)) {
      return EMPTY_DATA;
    }
    return {
      goals: parsed.goals,
      tasks: parsed.tasks,
      checkins: Array.isArray(parsed.checkins) ? parsed.checkins : [],
      settings: cleanSettings(parsed.settings),
    };
  } catch {
    return EMPTY_DATA;
  }
}

/** Save all data to localStorage, then tell the UI it changed. */
export function saveData(data: AppData): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  // Deferred to the next tick so listeners never run mid-render.
  setTimeout(() => window.dispatchEvent(new Event(DATA_CHANGED_EVENT)), 0);
}

/**
 * Demo data — so the first time you open the app you do not see an
 * empty screen, and you can see what the dashboard looks like.
 * The "Load demo data" button on the dashboard runs this.
 * It seeds three sample goals, a five-day streak, part-filled
 * progress for today, and a few past check-ins.
 * You can delete the goals from the Goals page before creating a real one.
 */
export function demoData(settings: Settings = DEFAULT_SETTINGS): AppData {
  const today = todayISO();

  // Three sample goals, so the dashboard looks alive in screenshots:
  // a coding goal, a fitness goal, and a study goal.
  const goalSpecs = [
    { title: "Learn React", days: 20, dailyMinutes: 60 },
    { title: "Build a morning fitness habit", days: 14, dailyMinutes: 30 },
    { title: "Prepare for semester exams", days: 25, dailyMinutes: 90 },
  ];
  const goals = goalSpecs.map((spec) => ({
    id: uid(),
    title: spec.title,
    deadline: addDays(today, spec.days),
    dailyMinutes: spec.dailyMinutes,
    status: "active" as const,
    createdAt: new Date().toISOString(),
  }));

  const tasks = goals.flatMap((goal) => generateTasks(goal));

  // Backfill the last five days with completed tasks, so the demo
  // opens with a real streak instead of starting from zero.
  for (let daysAgo = 1; daysAgo <= 5; daysAgo++) {
    for (const goal of goals) {
      tasks.push({
        id: uid(),
        goalId: goal.id,
        title: `Completed session — ${goal.title}`,
        date: addDays(today, -daysAgo),
        status: "done" as const,
        estimatedMinutes: goal.dailyMinutes,
      });
    }
  }

  // Today: two tasks already done, the rest still pending, so the
  // progress ring opens part-filled and ticking one more is satisfying.
  let doneMarked = 0;
  for (const task of tasks) {
    if (task.date === today && doneMarked < 2) {
      task.status = "done";
      doneMarked++;
    }
  }
  tasks.push({
    id: uid(),
    goalId: goals[0].id,
    title: "Push today's code to GitHub and write a short progress note",
    date: today,
    status: "pending" as const,
    estimatedMinutes: 15,
  });

  // A few past check-ins, so the check-in history is not empty either.
  const checkins = [3, 2, 1].map((daysAgo, i) => {
    const mood = [4, 3, 5][i];
    return {
      id: uid(),
      date: addDays(today, -daysAgo),
      completedCount: 3,
      totalCount: 3,
      note: ["Good focus today.", "Class ran long, still finished.", "Full energy — best day this week."][i],
      mood,
      feedback: checkinFeedback(3, 3, mood),
    };
  });

  // Keep the user's chosen names — loading demo data should not rename anyone.
  return { goals, tasks, checkins, settings };
}
