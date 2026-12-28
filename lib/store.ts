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
import { generateTasks } from "./plan";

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
 * You can delete it from the Goals page before creating a real goal.
 */
export function demoData(settings: Settings = DEFAULT_SETTINGS): AppData {
  const today = todayISO();
  const goal = {
    id: uid(),
    title: "Learn React",
    deadline: addDays(today, 13), // a two-week demo goal
    dailyMinutes: 60,
    status: "active" as const,
    createdAt: new Date().toISOString(),
  };
  const tasks = generateTasks(goal);
  // (Tasks start as pending; tick one off to see the streak work)
  // Keep the user's chosen names — loading demo data should not rename anyone.
  return { goals: [goal], tasks, checkins: [], settings };
}
