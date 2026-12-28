"use client";

/**
 * page.tsx — Landing page (the "/" route).
 * The pitch and a button to the dashboard. It is a client
 * component because the copy uses the name you gave your
 * assistant in Settings — rename it, and this page follows.
 */

import Link from "next/link";
import { useAppData } from "@/lib/useAppData";
import { DEFAULT_SETTINGS } from "@/lib/types";

export default function HomePage() {
  const { data, loaded } = useAppData();
  const { assistantName, userName } = data.settings;

  // First-run hint: only while both names are still the defaults.
  const isDefault =
    assistantName === DEFAULT_SETTINGS.assistantName &&
    userName === DEFAULT_SETTINGS.userName;

  const features = [
    {
      title: "Set a goal",
      text: `"Learn React in 30 days, one hour a day" — just say that much, and ${assistantName} breaks it into small daily tasks.`,
    },
    {
      title: "Track every day",
      text: "Today's tasks, a progress ring, and your streak on one dashboard. Tick tasks off and watch your progress grow.",
    },
    {
      title: "Check in each evening",
      text: `How did the day go, and how was your mood? ${assistantName} reviews it and shapes tomorrow's plan around it.`,
    },
  ];

  return (
    <div className="flex flex-col items-center text-center">
      {/* Glowing orb — this becomes the face of the voice assistant in a later phase */}
      <div className="orb mt-10 h-32 w-32 rounded-full sm:h-40 sm:w-40" />

      <h1 className="mt-10 text-4xl font-bold tracking-tight sm:text-5xl">
        Meet <span className="text-glow">{assistantName}</span>
      </h1>
      <p className="mt-4 max-w-xl text-base text-slate-300 sm:text-lg">
        Your personal AI assistant — it breaks your goals into daily tasks,
        tracks your progress every day, and keeps you on course.
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/dashboard"
          className="rounded-full bg-glow px-6 py-3 font-semibold text-ink transition hover:brightness-110"
        >
          Open dashboard →
        </Link>
        <Link
          href="/goals"
          className="rounded-full border border-white/15 px-6 py-3 font-semibold text-slate-100 transition hover:bg-white/5"
        >
          Create your first goal
        </Link>
      </div>

      {loaded && isDefault && (
        <Link
          href="/settings"
          className="mt-5 text-sm text-slate-400 underline-offset-4 transition hover:text-glow hover:underline"
        >
          Make it yours — rename your assistant →
        </Link>
      )}

      <div className="mt-14 grid w-full gap-4 text-left sm:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="rounded-2xl border border-white/10 bg-panel p-5">
            <h2 className="font-semibold text-glow">{f.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.text}</p>
          </div>
        ))}
      </div>

      <p className="mt-10 max-w-lg text-xs text-slate-500">
        Phase 1 is local-first: no login, no API keys — your data is saved in
        your browser. Chat, calendar, and voice arrive in the next phases.
      </p>
    </div>
  );
}
