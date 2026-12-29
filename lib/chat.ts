/**
 * chat.ts — Shared shapes and helpers for the Phase 2 chat brain.
 *
 * The browser sends a small snapshot of the user's world (goals,
 * today's tasks, streak, recent check-ins, chosen names) to the
 * server route, which asks an AI provider (Gemini first, then
 * OpenRouter, Groq, NVIDIA as fallbacks) and returns a reply plus optional
 * structured actions. Actions are deliberately tiny and safe:
 *   - mark_task_done: small change, applied immediately
 *   - add_goal:       big change, only after the user confirms
 */

import { AppData } from "./types";
import type { CalendarEvent } from "./calendar";
import { addDays, todayISO } from "./dates";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: string;
  /** Which AI provider answered (only set when it was not Gemini). */
  provider?: string;
}

export type ChatAction =
  | { type: "mark_task_done"; taskId: string }
  | { type: "add_goal"; title: string; deadline: string; dailyMinutes: number };

export interface ChatContext {
  assistantName: string;
  userName: string;
  today: string;
  streak: number;
  goals: { id: string; title: string; deadline: string; dailyMinutes: number; status: string }[];
  todaysTasks: { id: string; title: string; status: string; estimatedMinutes: number; goalTitle: string }[];
  recentCheckins: { date: string; completedCount: number; totalCount: number; mood: number; note: string }[];
  /** Today's Google Calendar events, when connected (Phase 3b). */
  calendar: {
    connected: boolean;
    events: { title: string; start: string; end: string; allDay: boolean }[];
  };
  /** Yesterday's check-in, for the morning briefing. Null if none. */
  yesterdayCheckin: { completedCount: number; totalCount: number; mood: number; note: string } | null;
}

/** Streak: consecutive days (ending today or yesterday) with a done task or check-in. */
export function calcStreak(data: AppData): number {
  const doneDates = new Set(data.tasks.filter((t) => t.status === "done").map((t) => t.date));
  const checkinDates = new Set(data.checkins.map((c) => c.date));
  let streak = 0;
  let cursor = todayISO();
  if (!doneDates.has(cursor) && !checkinDates.has(cursor)) cursor = addDays(cursor, -1);
  while (doneDates.has(cursor) || checkinDates.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Build the context snapshot the client sends with every message. */
export function buildContext(
  data: AppData,
  calendarEvents: CalendarEvent[] = [],
  calendarConnected = false
): ChatContext {
  const today = todayISO();
  const goalTitle = new Map(data.goals.map((g) => [g.id, g.title]));
  return {
    assistantName: data.settings.assistantName,
    userName: data.settings.userName,
    today,
    streak: calcStreak(data),
    goals: data.goals
      .filter((g) => g.status === "active")
      .map((g) => ({ id: g.id, title: g.title, deadline: g.deadline, dailyMinutes: g.dailyMinutes, status: g.status })),
    todaysTasks: data.tasks
      .filter((t) => t.date === today)
      .map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        estimatedMinutes: t.estimatedMinutes,
        goalTitle: goalTitle.get(t.goalId) ?? "",
      })),
    calendar: {
      connected: calendarConnected,
      events: calendarEvents.slice(0, 20).map((e) => ({
        title: e.title,
        start: e.start,
        end: e.end,
        allDay: e.allDay,
      })),
    },
    yesterdayCheckin: (() => {
      const y = data.checkins.find((c) => c.date === addDays(today, -1));
      return y
        ? { completedCount: y.completedCount, totalCount: y.totalCount, mood: y.mood, note: y.note }
        : null;
    })(),
    recentCheckins: [...data.checkins]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5)
      .map((c) => ({
        date: c.date,
        completedCount: c.completedCount,
        totalCount: c.totalCount,
        mood: c.mood,
        note: c.note,
      })),
  };
}

/**
 * Offline demo reply — used when no provider key is set, so the
 * chat page can still be tested. It only summarises the context it
 * was given; it never pretends to be the real AI brain.
 */
export function demoReply(ctx: ChatContext): string {
  const done = ctx.todaysTasks.filter((t) => t.status === "done").length;
  const total = ctx.todaysTasks.length;
  const pending = ctx.todaysTasks.filter((t) => t.status !== "done");
  const lines = [
    `[Demo mode] Hi ${ctx.userName}, I am ${ctx.assistantName} running without a connected brain yet.`,
    total === 0
      ? "You have no tasks scheduled for today."
      : `Today: ${done}/${total} tasks done. Your streak is ${ctx.streak} day${ctx.streak === 1 ? "" : "s"}.`,
  ];
  if (pending.length > 0) lines.push(`Next up: ${pending[0].title}.`);
  if (ctx.calendar.connected) {
    lines.push(
      ctx.calendar.events.length === 0
        ? "Calendar: nothing scheduled today."
        : `Calendar today: ${ctx.calendar.events.map((e) => e.title).join(", ")}.`
    );
  }
  if (ctx.yesterdayCheckin) {
    lines.push(
      `Yesterday you finished ${ctx.yesterdayCheckin.completedCount}/${ctx.yesterdayCheckin.totalCount} tasks (mood ${ctx.yesterdayCheckin.mood}/5).`
    );
  }
  if (ctx.goals.length > 0) {
    lines.push(`Active goals: ${ctx.goals.map((g) => g.title).join(", ")}.`);
  }
  lines.push("Connect an AI key such as GEMINI_API_KEY (see the README) and I will answer for real.");
  return lines.join("\n");
}
