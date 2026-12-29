"use client";

/**
 * chat/page.tsx — Talk to your assistant (Phase 2 brain).
 *
 * Sends your message plus a snapshot of your goals/tasks/streak to
 * /api/chat, which calls an AI provider on the server (Gemini first,
 * then OpenRouter, Groq, NVIDIA as fallbacks). Small actions
 * (marking a task done) are applied right away; big changes
 * (adding a goal) always ask for your confirmation first.
 * Chat history is saved in localStorage under its own key, so the
 * Phase 1 data model is untouched.
 */

import { useEffect, useRef, useState } from "react";
import Orb from "@/components/Orb";
import { useAppData } from "@/lib/useAppData";
import { ChatAction, ChatMessage, buildContext } from "@/lib/chat";
import { generateTasks } from "@/lib/plan";
import { useCalendar } from "@/lib/useCalendar";
import { uid } from "@/lib/types";

const CHAT_KEY = "voithos-chat-v1";

function loadHistory(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(CHAT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(-100) : [];
  } catch {
    return [];
  }
}

export default function ChatPage() {
  const { data, update, loaded } = useAppData();
  const calendar = useCalendar();
  const { assistantName, userName } = data.settings;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [pendingGoal, setPendingGoal] = useState<Extract<ChatAction, { type: "add_goal" }> | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages(loadHistory());
    fetch("/api/chat")
      .then((r) => r.json())
      .then((d) => setConfigured(Boolean(d.configured)))
      .catch(() => setConfigured(false));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending, pendingGoal]);

  function pushMessages(next: ChatMessage[]) {
    setMessages((old) => {
      const merged = [...old, ...next].slice(-100);
      window.localStorage.setItem(CHAT_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  function note(text: string, provider?: string): ChatMessage {
    return { id: uid(), role: "assistant", text, at: new Date().toISOString(), provider };
  }

  async function send() {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setSending(true);
    const userMsg: ChatMessage = { id: uid(), role: "user", text, at: new Date().toISOString() };
    pushMessages([userMsg]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-12).map((m) => ({ role: m.role, text: m.text })),
          context: buildContext(data, calendar.events, calendar.status === "connected"),
        }),
      });
      const result = await res.json();
      const reply: string = result.reply ?? "Something went wrong. Please try again.";
      const actions: ChatAction[] = Array.isArray(result.actions) ? result.actions : [];
      // Only label the brain when a fallback provider answered.
      const provider =
        typeof result.provider === "string" && result.provider !== "Gemini"
          ? result.provider
          : undefined;
      const notes: ChatMessage[] = [note(reply, provider)];

      for (const action of actions) {
        if (action.type === "mark_task_done") {
          // Small change: apply now and say so in the chat.
          const task = data.tasks.find((t) => t.id === action.taskId);
          if (task && task.status !== "done") {
            update((d) => ({
              ...d,
              tasks: d.tasks.map((t) => (t.id === action.taskId ? { ...t, status: "done" as const } : t)),
            }));
            notes.push(note(`✓ Marked done: ${task.title}`));
          }
        } else if (action.type === "add_goal") {
          // Big change: never apply without the user's confirmation.
          setPendingGoal(action);
        }
      }
      pushMessages(notes);
    } catch {
      pushMessages([note("I could not reach the server. Is the dev server still running?")]);
    } finally {
      setSending(false);
    }
  }

  function confirmGoal() {
    if (!pendingGoal) return;
    const goal = {
      id: uid(),
      title: pendingGoal.title,
      deadline: pendingGoal.deadline,
      dailyMinutes: pendingGoal.dailyMinutes,
      status: "active" as const,
      createdAt: new Date().toISOString(),
    };
    const tasks = generateTasks(goal);
    update((d) => ({ ...d, goals: [...d.goals, goal], tasks: [...d.tasks, ...tasks] }));
    pushMessages([
      note(`✓ Goal added: ${goal.title} — ${tasks.length} daily tasks created until ${goal.deadline}.`),
    ]);
    setPendingGoal(null);
  }

  function clearChat() {
    setMessages([]);
    setPendingGoal(null);
    window.localStorage.removeItem(CHAT_KEY);
  }

  if (!loaded) return null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-4 py-8">
      {/* Assistant presence */}
      <div className="flex items-center gap-4">
        <Orb size={64} />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">
            Chat with <span className="text-glow">{assistantName}</span>
          </h1>
          <p className="text-sm text-slate-400">
            Hi {userName} — ask about your progress, or tell {assistantName} a task is done.
          </p>
        </div>
        <button
          onClick={clearChat}
          className="ml-auto shrink-0 rounded-full border border-white/10 px-3 py-1.5 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white"
        >
          Clear chat
        </button>
      </div>

      {/* Brain status */}
      {configured === false && (
        <div className="mt-5 rounded-3xl border border-amber-300/25 bg-amber-400/10 p-4 text-sm text-amber-100">
          <strong>Demo mode:</strong> my brain is not connected yet. Add an AI key such as{" "}
          <code className="rounded bg-black/30 px-1">GEMINI_API_KEY</code> to{" "}
          <code className="rounded bg-black/30 px-1">.env.local</code> and restart the server to
          chat for real — steps are in the README. Until then I can only summarise your progress.
        </div>
      )}

      {/* Messages */}
      <div className="mt-6 flex min-h-[40vh] flex-col gap-3">
        {messages.length === 0 && (
          <div className="rounded-3xl border border-dashed border-cyan-300/25 bg-panel p-8 text-center text-slate-300">
            Try: “How is my progress today?” or “Aaj ka task ho gaya”.
          </div>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[85%] whitespace-pre-wrap rounded-3xl border p-4 text-sm leading-relaxed ${
              m.role === "user"
                ? "self-end border-cyan-300/30 bg-cyan-400/15 text-cyan-50"
                : "self-start border-white/10 bg-panel text-slate-200"
            }`}
          >
            {m.text}
            {m.provider && (
              <span className="mt-2 block text-[11px] text-slate-500">via {m.provider}</span>
            )}
          </div>
        ))}
        {sending && (
          <div className="self-start rounded-3xl border border-white/10 bg-panel p-4 text-sm text-slate-400">
            {assistantName} is thinking…
          </div>
        )}

        {/* Big-change confirmation */}
        {pendingGoal && (
          <div className="self-start rounded-3xl border border-cyan-300/35 bg-panel p-4 text-sm">
            <p className="text-slate-200">
              Add this goal? <strong>{pendingGoal.title}</strong> — until {pendingGoal.deadline},{" "}
              {pendingGoal.dailyMinutes} minutes/day. Daily tasks will be created automatically.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                onClick={confirmGoal}
                className="rounded-full bg-cyan-400/90 px-4 py-1.5 font-medium text-slate-950 transition hover:bg-cyan-300"
              >
                Yes, add it
              </button>
              <button
                onClick={() => {
                  setPendingGoal(null);
                  pushMessages([note("Okay, I did not add that goal.")]);
                }}
                className="rounded-full border border-white/15 px-4 py-1.5 text-slate-300 transition hover:bg-white/5"
              >
                No
              </button>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        className="sticky bottom-4 mt-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Message ${assistantName}…`}
          className="min-w-0 flex-1 rounded-full border border-white/10 bg-[#04070f]/85 px-5 py-3 text-sm text-slate-100 backdrop-blur-xl outline-none placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="shrink-0 rounded-full bg-cyan-400/90 px-5 py-3 text-sm font-medium text-slate-950 transition hover:bg-cyan-300 disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </div>
  );
}
