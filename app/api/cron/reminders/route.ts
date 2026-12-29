/**
 * app/api/cron/reminders/route.ts — Morning briefing emails (Phase 3b).
 *
 * A cron job (Vercel Cron once deployed; see the README) calls this
 * route regularly — every 15 minutes is ideal. For every user who
 * turned reminders on in Settings, if it is now their chosen local
 * time (within the last hour) and they have not been emailed today,
 * we send one short briefing: today's tasks and their streak.
 *
 * Safety and honesty:
 * - The route refuses to run without the right secret header
 *   (Authorization: Bearer <CRON_SECRET>, which Vercel Cron sends
 *   automatically when CRON_SECRET is set; or x-cron-secret).
 * - Email goes through Resend (RESEND_API_KEY). Reading every
 *   user's profile needs the Supabase service-role key — server
 *   only, from SUPABASE_SERVICE_ROLE_KEY, never NEXT_PUBLIC_.
 * - If any of that is missing, the route says so plainly instead
 *   of pretending. On localhost you can test-call it with curl;
 *   the real "every morning" behaviour starts after deployment.
 * - ?dryRun=1 reports who would be emailed, sending nothing.
 *   ?force=1 ignores the clock and the once-a-day guard (testing).
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

interface ProfileRow {
  user_id: string;
  assistant_name: string | null;
  user_name: string | null;
  email: string | null;
  reminder_time: string | null;
  timezone: string | null;
  last_reminder_date: string | null;
}

/** The user's local date ("YYYY-MM-DD") and minutes since midnight. */
function localNow(timezone: string): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

function parseTime(value: string | null): number {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? "");
  if (!match) return 8 * 60;
  return Number(match[1]) * 60 + Number(match[2]);
}

async function handle(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: "CRON_SECRET is not set, so reminders are disabled." },
      { status: 503 }
    );
  }
  const given =
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    req.headers.get("x-cron-secret") ??
    "";
  if (given !== secret) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const missing = [
    !supabaseUrl && "NEXT_PUBLIC_SUPABASE_URL",
    !serviceKey && "SUPABASE_SERVICE_ROLE_KEY",
    !resendKey && "RESEND_API_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: `Reminder email is not set up yet. Missing env: ${missing.join(", ")}.`,
      },
      { status: 503 }
    );
  }

  const dryRun = req.nextUrl.searchParams.get("dryRun") === "1";
  const force = req.nextUrl.searchParams.get("force") === "1";
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "Voithos <onboarding@resend.dev>";

  // Server-only client: the service-role key bypasses Row Level
  // Security, which is exactly why it must never reach the browser.
  const supabase = createClient(supabaseUrl!, serviceKey!, {
    auth: { persistSession: false },
  });

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select(
      "user_id, assistant_name, user_name, email, reminder_time, timezone, last_reminder_date"
    )
    .eq("reminder_enabled", true)
    .not("email", "is", null);
  if (error) {
    console.error("Voithos reminders: profile load failed:", error.message);
    return NextResponse.json(
      { ok: false, error: "Could not load reminder profiles. Did you re-run supabase/schema.sql?" },
      { status: 500 }
    );
  }

  let sent = 0;
  let skippedNotDue = 0;
  let skippedAlreadySent = 0;
  let failed = 0;

  for (const profile of (profiles ?? []) as ProfileRow[]) {
    const timezone = profile.timezone?.trim() || "Asia/Kolkata";
    let now: { date: string; minutes: number };
    try {
      now = localNow(timezone);
    } catch {
      now = localNow("Asia/Kolkata");
    }
    const dueAt = parseTime(profile.reminder_time);
    // Due from the chosen time until an hour after it, once a day.
    const inWindow = now.minutes >= dueAt && now.minutes < dueAt + 60;
    if (!force && !inWindow) {
      skippedNotDue++;
      continue;
    }
    if (!force && profile.last_reminder_date === now.date) {
      skippedAlreadySent++;
      continue;
    }
    if (dryRun) {
      sent++; // would send
      continue;
    }

    const { data: tasks } = await supabase
      .from("tasks")
      .select("title, status, estimated_minutes")
      .eq("user_id", profile.user_id)
      .eq("date", now.date);
    const todays = tasks ?? [];
    const pending = todays.filter((t) => t.status !== "done");
    const assistantName = profile.assistant_name?.trim() || "Voithos";
    const userName = profile.user_name?.trim() || "there";

    const lines = [
      `Good morning, ${userName}. ${assistantName} here with your briefing.`,
      "",
      todays.length === 0
        ? "No tasks scheduled for today. A good day to set a goal."
        : pending.length === 0
          ? `All ${todays.length} of today's tasks are already done.`
          : `Today: ${pending.length} of ${todays.length} tasks to do.`,
      ...pending.map((t) => `  • ${t.title} (~${t.estimated_minutes} minutes)`),
      "",
      "Open Voithos to tick them off and keep the streak alive.",
    ];

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from,
          to: [profile.email],
          subject: `☀ Your morning briefing from ${assistantName}`,
          text: lines.join("\n"),
        }),
      });
      if (!res.ok) throw new Error(`Resend responded ${res.status}`);
      await supabase
        .from("profiles")
        .update({ last_reminder_date: now.date })
        .eq("user_id", profile.user_id);
      sent++;
    } catch (err) {
      failed++;
      console.error(
        "Voithos reminders: send failed:",
        err instanceof Error ? err.message : "unknown error"
      );
    }
  }

  return NextResponse.json({
    ok: true,
    dryRun,
    force,
    checked: (profiles ?? []).length,
    sent,
    skippedNotDue,
    skippedAlreadySent,
    failed,
  });
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
