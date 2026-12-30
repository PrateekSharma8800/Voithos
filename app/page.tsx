"use client";

/**
 * page.tsx — Landing page (the "/" route).
 * The pitch and a button to the dashboard. It is a client
 * component because the copy uses the name you gave your
 * assistant in Settings — rename it, and this page follows.
 */

import Link from "next/link";
import Orb from "@/components/Orb";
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
      icon: "◎",
      title: "Set a goal",
      text: `"Learn React in 30 days, one hour a day" — just say that much, and ${assistantName} breaks it into small daily tasks.`,
    },
    {
      icon: "◉",
      title: "Talk to it",
      text: `Ask ${assistantName} how your progress looks, tell it a task is done, or add a goal by just saying it — in English or Hinglish, it replies in your language.`,
    },
    {
      icon: "☾",
      title: "Start with a briefing",
      text: "Your morning briefing brings today's tasks, your streak, yesterday's check-in, and your Google Calendar together in one place.",
    },
  ];

  const phases = [
    { label: "Phase 1 · Memory", state: "Live now" },
    { label: "Phase 2 · Brain", state: "Live now" },
    { label: "Phase 3 · Senses", state: "Live now" },
    { label: "Phase 4 · Voice", state: "Next" },
    { label: "Phase 5 · Desktop companion", state: "Planned" },
    { label: "Phase 6 · Mobile app", state: "Planned" },
  ];

  return (
    <div className="flex flex-col items-center text-center">
      {/* The assistant's face — breathing core, orbiting HUD rings.
          In Phase 4 this orb becomes the voice interface. */}
      <div className="rise-in mt-12 sm:mt-16">
        <Orb size={176} />
      </div>

      <p
        className="rise-in mt-12 inline-flex items-center gap-2 rounded-full border border-teal-300/25 bg-teal-400/10 px-4 py-1.5 text-xs font-medium tracking-wide text-teal-200"
        style={{ animationDelay: "0.1s" }}
      >
        <span className="status-dot h-2 w-2 rounded-full bg-teal-300" />
        {assistantName} is online · Phase 3
      </p>

      <h1
        className="rise-in mt-6 text-5xl font-bold tracking-tight sm:text-6xl"
        style={{ animationDelay: "0.18s" }}
      >
        Meet <span className="text-gradient">{assistantName}</span>
      </h1>
      <p
        className="rise-in mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg"
        style={{ animationDelay: "0.26s" }}
      >
        Your personal AI assistant — it breaks your goals into daily tasks,
        tracks your progress every day, and keeps you on course.
      </p>

      <div
        className="rise-in mt-9 flex flex-wrap justify-center gap-3"
        style={{ animationDelay: "0.34s" }}
      >
        <Link
          href="/dashboard"
          className="rounded-full bg-glow px-7 py-3 font-semibold text-ink"
        >
          Open dashboard →
        </Link>
        <Link
          href="/goals"
          className="rounded-full border border-cyan-200/25 bg-white/[0.03] px-7 py-3 font-semibold text-slate-100 backdrop-blur transition hover:border-cyan-300/50 hover:bg-cyan-400/10 hover:shadow-glow"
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

      <div className="mt-16 grid w-full gap-4 text-left sm:grid-cols-3">
        {features.map((f, i) => (
          <div
            key={f.title}
            className="card-hover rise-in rounded-3xl border border-white/10 bg-panel p-6"
            style={{ animationDelay: `${0.42 + i * 0.1}s` }}
          >
            <p className="text-2xl text-glow [text-shadow:0_0_18px_rgba(34,211,238,0.8)]">
              {f.icon}
            </p>
            <h2 className="mt-3 font-semibold text-slate-50">{f.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.text}</p>
          </div>
        ))}
      </div>

      {/* The roadmap as a HUD strip */}
      <div
        className="rise-in mt-6 grid w-full grid-cols-2 gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 text-left lg:grid-cols-3"
        style={{ animationDelay: "0.72s" }}
      >
        {phases.map((phase) => (
          <div key={phase.label} className="bg-[#070e1d]/90 px-5 py-4 backdrop-blur">
            <p className="hud-label">{phase.state}</p>
            <p className="mt-1.5 text-sm font-semibold text-slate-100">{phase.label}</p>
          </div>
        ))}
      </div>

      <p className="mt-10 max-w-lg text-xs leading-relaxed text-slate-500">
        Log in with Google or a magic link and your goals, tasks, and
        check-ins sync to your account across devices. Prefer not to? It
        still works fully in local mode, saved in your browser. Voice is
        next.
      </p>
    </div>
  );
}
