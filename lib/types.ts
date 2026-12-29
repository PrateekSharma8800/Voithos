/**
 * types.ts — The shape of the app's data.
 *
 * These are the same entities as the database tables in the
 * blueprint: goals, tasks, checkins, settings. In Phase 1 they are saved in
 * the browser's localStorage. In Phase 2 the same shapes become
 * Supabase (Postgres) tables — that is why the names look like a
 * database schema.
 */

/** One big goal, e.g. "Learn React in 30 days". */
export interface Goal {
  id: string;
  title: string;
  /** Deadline in "YYYY-MM-DD" format (e.g. "2027-01-27"). */
  deadline: string;
  /** How many minutes per day you will give this goal. */
  dailyMinutes: number;
  status: "active" | "done" | "paused";
  createdAt: string;
}

/** One small daily task generated from a goal. */
export interface Task {
  id: string;
  /** Which goal this task belongs to (Goal.id). */
  goalId: string;
  title: string;
  /** The day it is scheduled for, "YYYY-MM-DD". */
  date: string;
  status: "pending" | "done" | "missed";
  estimatedMinutes: number;
}

/** The evening daily check-in. */
export interface Checkin {
  id: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** How many tasks were completed that day / how many there were. */
  completedCount: number;
  totalCount: number;
  /** Your own note, e.g. "felt tired today". */
  note: string;
  /** Mood/energy, from 1 (very low) to 5 (great). */
  mood: number;
  /** Assistant feedback (rule-based in Phase 1, AI later). */
  feedback: string;
}

/**
 * Personalization settings — the assistant is yours, so you name it.
 * "Voithos" is the product name; the assistant's name is whatever
 * you choose in Settings (for example, "Mehak"). The user name is
 * how the assistant greets you.
 */
export interface Settings {
  assistantName: string;
  userName: string;
  /** Morning reminder email on/off (Phase 3b). */
  reminderEnabled: boolean;
  /** Local time for the reminder, "HH:MM" (24-hour). */
  reminderTime: string;
  /** IANA timezone the reminder time is in, e.g. "Asia/Kolkata". */
  timezone: string;
}

/** Defaults used on first run, and for old saved data without settings. */
export const DEFAULT_SETTINGS: Settings = {
  assistantName: "Voithos",
  userName: "Prateek",
  reminderEnabled: false,
  reminderTime: "08:00",
  timezone: "Asia/Kolkata",
};

/** All app data in one object — this is what gets saved to localStorage. */
export interface AppData {
  goals: Goal[];
  tasks: Task[];
  checkins: Checkin[];
  settings: Settings;
}

/** Empty data, for when the app opens for the first time. */
export const EMPTY_DATA: AppData = {
  goals: [],
  tasks: [],
  checkins: [],
  settings: DEFAULT_SETTINGS,
};

/** A unique id for each goal/task/checkin. */
export function uid(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}
