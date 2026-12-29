/**
 * sync.ts — Moving app data between this browser and Supabase.
 *
 * Design (kept deliberately simple and safe):
 * - Logged out / no Supabase env: nothing here runs; localStorage
 *   stays the only store, exactly like Phase 1/2.
 * - On login: cloud data is loaded and becomes the truth. The old
 *   local copy is kept as a backup in localStorage first — data is
 *   never silently deleted.
 * - If the cloud is empty but this browser has data, the user is
 *   asked before anything is uploaded (see components/SyncManager).
 * - After that, every local change is pushed to the cloud with a
 *   short debounce. Chat history stays local for now.
 */

import { AppData, Checkin, DEFAULT_SETTINGS, Goal, Task } from "./types";
import { getSupabase } from "./supabase";

export const LOCAL_BACKUP_KEY = "voithos-data-backup-v1";

/** True when data holds anything worth migrating. */
export function hasData(data: AppData): boolean {
  return data.goals.length > 0 || data.tasks.length > 0 || data.checkins.length > 0;
}

/** Load the logged-in user's data from Supabase. Null on error. */
export async function loadCloudData(userId: string): Promise<AppData | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const [profile, goals, tasks, checkins] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("goals").select("*").eq("user_id", userId),
    supabase.from("tasks").select("*").eq("user_id", userId),
    supabase.from("checkins").select("*").eq("user_id", userId),
  ]);
  if (goals.error || tasks.error || checkins.error) {
    console.error("Voithos sync: cloud load failed", goals.error ?? tasks.error ?? checkins.error);
    return null;
  }
  return {
    settings: {
      assistantName: profile.data?.assistant_name?.trim() || DEFAULT_SETTINGS.assistantName,
      userName: profile.data?.user_name?.trim() || DEFAULT_SETTINGS.userName,
      reminderEnabled: profile.data?.reminder_enabled === true,
      reminderTime:
        typeof profile.data?.reminder_time === "string" &&
        /^\d{2}:\d{2}$/.test(profile.data.reminder_time)
          ? profile.data.reminder_time
          : DEFAULT_SETTINGS.reminderTime,
      timezone: profile.data?.timezone?.trim() || DEFAULT_SETTINGS.timezone,
    },
    goals: (goals.data ?? []).map(
      (g): Goal => ({
        id: g.id,
        title: g.title,
        deadline: g.deadline,
        dailyMinutes: g.daily_minutes,
        status: g.status,
        createdAt: g.created_at,
      })
    ),
    tasks: (tasks.data ?? []).map(
      (t): Task => ({
        id: t.id,
        goalId: t.goal_id,
        title: t.title,
        date: t.date,
        status: t.status,
        estimatedMinutes: t.estimated_minutes,
      })
    ),
    checkins: (checkins.data ?? []).map(
      (c): Checkin => ({
        id: c.id,
        date: c.date,
        completedCount: c.completed_count,
        totalCount: c.total_count,
        note: c.note ?? "",
        mood: c.mood,
        feedback: c.feedback ?? "",
      })
    ),
  };
}

/**
 * Push the full local state to the cloud: upsert everything that
 * exists locally, delete cloud rows that no longer exist locally.
 * Order matters because tasks point at goals.
 */
export async function pushCloudData(userId: string, data: AppData, email?: string | null): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  try {
    let profile = await supabase.from("profiles").upsert({
      user_id: userId,
      assistant_name: data.settings.assistantName,
      user_name: data.settings.userName,
      // Phase 3b reminders: the cron job reads these server-side.
      email: email ?? null,
      reminder_enabled: data.settings.reminderEnabled,
      reminder_time: data.settings.reminderTime,
      timezone: data.settings.timezone,
      updated_at: new Date().toISOString(),
    });
    if (profile.error) {
      // Older database without the Phase 3b columns (schema.sql not
      // re-run yet): save the names only, so sync never breaks.
      profile = await supabase.from("profiles").upsert({
        user_id: userId,
        assistant_name: data.settings.assistantName,
        user_name: data.settings.userName,
        updated_at: new Date().toISOString(),
      });
    }
    if (profile.error) throw profile.error;

    if (data.goals.length > 0) {
      const res = await supabase.from("goals").upsert(
        data.goals.map((g) => ({
          id: g.id,
          user_id: userId,
          title: g.title,
          deadline: g.deadline,
          daily_minutes: g.dailyMinutes,
          status: g.status,
          created_at: g.createdAt,
        })),
        { onConflict: "user_id,id" }
      );
      if (res.error) throw res.error;
    }
    if (data.tasks.length > 0) {
      const res = await supabase.from("tasks").upsert(
        data.tasks.map((t) => ({
          id: t.id,
          user_id: userId,
          goal_id: t.goalId,
          title: t.title,
          date: t.date,
          status: t.status,
          estimated_minutes: t.estimatedMinutes,
        })),
        { onConflict: "user_id,id" }
      );
      if (res.error) throw res.error;
    }
    if (data.checkins.length > 0) {
      const res = await supabase.from("checkins").upsert(
        data.checkins.map((c) => ({
          id: c.id,
          user_id: userId,
          date: c.date,
          completed_count: c.completedCount,
          total_count: c.totalCount,
          note: c.note,
          mood: c.mood,
          feedback: c.feedback,
        })),
        { onConflict: "user_id,id" }
      );
      if (res.error) throw res.error;
    }

    // Remove cloud rows deleted locally (tasks first, then goals).
    await deleteMissing(userId, "tasks", new Set(data.tasks.map((t) => t.id)));
    await deleteMissing(userId, "checkins", new Set(data.checkins.map((c) => c.id)));
    await deleteMissing(userId, "goals", new Set(data.goals.map((g) => g.id)));
    return true;
  } catch (err) {
    console.error("Voithos sync: cloud save failed", err);
    return false;
  }
}

async function deleteMissing(userId: string, table: string, keepIds: Set<string>) {
  const supabase = getSupabase();
  if (!supabase) return;
  const { data: rows, error } = await supabase.from(table).select("id").eq("user_id", userId);
  if (error || !rows) return;
  const stale = rows.map((r: { id: string }) => r.id).filter((id: string) => !keepIds.has(id));
  if (stale.length > 0) {
    await supabase.from(table).delete().eq("user_id", userId).in("id", stale);
  }
}
