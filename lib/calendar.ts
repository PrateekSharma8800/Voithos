/**
 * calendar.ts — Google Calendar, read-only (Phase 3b).
 *
 * How it works: the "Connect Google Calendar" button starts a
 * Google sign-in through Supabase with the calendar.readonly
 * scope added. Supabase hands back a short-lived Google
 * "provider token", and this file uses it to read today's events
 * straight from the Google Calendar API in the browser.
 *
 * Honest limits:
 * - The provider token lives about an hour. Supabase does not
 *   refresh it for us, so after it expires the app asks you to
 *   reconnect (one tap). We deliberately do not store Google
 *   refresh tokens in the browser.
 * - Events are read live and shown; they are never saved to
 *   Supabase or localStorage. The token itself is kept only in
 *   sessionStorage, so closing the tab forgets it.
 * - Without Supabase configured, or without connecting, the rest
 *   of Voithos works exactly as before.
 */

import { getSupabase, isSupabaseConfigured } from "./supabase";

export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";

const TOKEN_KEY = "voithos-google-provider-token";
const TOKEN_TTL_MS = 55 * 60 * 1000; // Google tokens last ~1 hour.

export interface CalendarEvent {
  id: string;
  title: string;
  /** ISO start, or "YYYY-MM-DD" for all-day events. */
  start: string;
  end: string;
  allDay: boolean;
  location?: string;
}

export type CalendarStatus =
  | "not-configured" // no Supabase env — local mode
  | "not-connected" // logged out, or calendar never connected
  | "expired" // token was there but Google rejected it
  | "connected"
  | "error";

/** Remember the provider token for this tab session only. */
export function saveProviderToken(token: string | null | undefined) {
  if (!token || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      TOKEN_KEY,
      JSON.stringify({ token, savedAt: Date.now() })
    );
  } catch {
    // sessionStorage unavailable — calendar just will not persist.
  }
}

function readCachedToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; savedAt?: number };
    if (!parsed.token || !parsed.savedAt) return null;
    if (Date.now() - parsed.savedAt > TOKEN_TTL_MS) {
      window.sessionStorage.removeItem(TOKEN_KEY);
      return null;
    }
    return parsed.token;
  } catch {
    return null;
  }
}

function clearCachedToken() {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

/**
 * Start the Google sign-in with the calendar scope added.
 * The browser leaves for Google and returns via /auth/callback,
 * which saves the provider token.
 */
export async function connectCalendar(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return "Cloud sync is not set up yet, so calendar cannot connect.";
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      scopes: CALENDAR_SCOPE,
      queryParams: { access_type: "offline", prompt: "consent" },
    },
  });
  return error ? error.message : null;
}

/** Today's events from the primary calendar, or why we cannot get them. */
export async function fetchTodaysEvents(): Promise<{
  status: CalendarStatus;
  events: CalendarEvent[];
}> {
  if (!isSupabaseConfigured) return { status: "not-configured", events: [] };
  const supabase = getSupabase();
  if (!supabase) return { status: "not-configured", events: [] };

  const { data } = await supabase.auth.getSession();
  if (!data.session) return { status: "not-connected", events: [] };

  // Fresh from a Google login, or cached from earlier in this tab.
  const token = data.session.provider_token ?? readCachedToken();
  if (!token) return { status: "not-connected", events: [] };
  if (data.session.provider_token) saveProviderToken(data.session.provider_token);

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const params = new URLSearchParams({
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "20",
  });

  let res: Response;
  try {
    res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
  } catch {
    return { status: "error", events: [] };
  }

  if (res.status === 401 || res.status === 403) {
    clearCachedToken();
    return { status: "expired", events: [] };
  }
  if (!res.ok) return { status: "error", events: [] };

  const body = await res.json().catch(() => null);
  const items: unknown[] = Array.isArray(body?.items) ? body.items : [];
  const events: CalendarEvent[] = items.map((raw) => {
    const item = raw as {
      id?: string;
      summary?: string;
      location?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    };
    const allDay = Boolean(item.start?.date && !item.start?.dateTime);
    return {
      id: item.id ?? Math.random().toString(36).slice(2),
      title: item.summary?.trim() || "(No title)",
      start: item.start?.dateTime ?? item.start?.date ?? "",
      end: item.end?.dateTime ?? item.end?.date ?? "",
      allDay,
      location: item.location?.trim() || undefined,
    };
  });
  return { status: "connected", events };
}

/** "9:30 AM" for timed events, "All day" for all-day ones. */
export function formatEventTime(event: CalendarEvent): string {
  if (event.allDay) return "All day";
  const d = new Date(event.start);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}
