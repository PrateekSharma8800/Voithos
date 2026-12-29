"use client";

/**
 * useCalendar.ts — Today's Google Calendar events for the UI.
 *
 * Loads once when a page opens. Status tells the page what to
 * show: the events, a Connect button, or a quiet note that
 * calendar is not set up (local mode keeps working regardless).
 */

import { useCallback, useEffect, useState } from "react";
import {
  CalendarEvent,
  CalendarStatus,
  connectCalendar,
  fetchTodaysEvents,
} from "./calendar";

export function useCalendar() {
  const [status, setStatus] = useState<CalendarStatus | "loading">("loading");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [connectError, setConnectError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const result = await fetchTodaysEvents();
    setStatus(result.status);
    setEvents(result.events);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  /** Leaves for Google sign-in with the calendar scope. */
  async function connect() {
    setConnectError(await connectCalendar());
  }

  return { status, events, connect, connectError, reload };
}
