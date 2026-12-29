/**
 * app/api/chat/route.ts — The Phase 2 brain, server side only.
 *
 * The browser POSTs { message, history, context } here. This route
 * tries AI providers in order — Gemini, OpenRouter, Groq, NVIDIA —
 * using whichever API keys are set in the environment. If one
 * provider fails (network, quota, bad key), the next one answers,
 * so the assistant does not go silent when a single free tier runs
 * out. Keys never reach the browser and are never hard-coded or
 * logged. Without any key, the route answers in a clearly labelled
 * demo mode so the chat page can still be tested.
 *
 * Response shape:
 * { mode: "ai" | "demo", provider?: string, reply: string, actions: ChatAction[] }
 */

import { NextRequest, NextResponse } from "next/server";
import { ChatAction, ChatContext, demoReply } from "@/lib/chat";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/** One AI provider in the fallback chain. */
interface Provider {
  name: string;
  apiKey: string;
  model: string;
  /** OpenAI-compatible endpoint; undefined means Gemini's own API. */
  endpoint?: string;
}

/** Providers in try-order, keeping only the ones with a key set. */
function configuredProviders(): Provider[] {
  const all: (Provider | null)[] = [
    process.env.GEMINI_API_KEY
      ? {
          name: "Gemini",
          apiKey: process.env.GEMINI_API_KEY,
          model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
        }
      : null,
    process.env.OPENROUTER_API_KEY
      ? {
          name: "OpenRouter",
          apiKey: process.env.OPENROUTER_API_KEY,
          // "openrouter/free" routes to whichever free model is up.
          model: process.env.OPENROUTER_MODEL?.trim() || "openrouter/free",
          endpoint: "https://openrouter.ai/api/v1/chat/completions",
        }
      : null,
    process.env.GROQ_API_KEY
      ? {
          name: "Groq",
          apiKey: process.env.GROQ_API_KEY,
          model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
          endpoint: "https://api.groq.com/openai/v1/chat/completions",
        }
      : null,
    process.env.NVIDIA_API_KEY
      ? {
          name: "NVIDIA",
          apiKey: process.env.NVIDIA_API_KEY,
          model: process.env.NVIDIA_MODEL?.trim() || "meta/llama-3.3-70b-instruct",
          endpoint: "https://integrate.api.nvidia.com/v1/chat/completions",
        }
      : null,
  ];
  return all.filter((p): p is Provider => p !== null);
}

/** GET: lets the chat page show whether any brain is connected. */
export async function GET() {
  const providers = configuredProviders();
  return NextResponse.json({
    configured: providers.length > 0,
    providers: providers.map((p) => p.name),
  });
}

function systemPrompt(ctx: ChatContext): string {
  return [
    `You are ${ctx.assistantName}, the personal AI assistant inside Voithos, talking to ${ctx.userName}.`,
    `Today is ${ctx.today}. Current streak: ${ctx.streak} days.`,
    `Active goals: ${JSON.stringify(ctx.goals)}`,
    `Today's tasks (id, title, status): ${JSON.stringify(ctx.todaysTasks)}`,
    `Recent check-ins: ${JSON.stringify(ctx.recentCheckins)}`,
    `Yesterday's check-in: ${JSON.stringify(ctx.yesterdayCheckin ?? null)}`,
    ctx.calendar?.connected
      ? `Today's calendar events: ${JSON.stringify(ctx.calendar.events)}`
      : "Google Calendar is not connected, so you do not know the user's calendar. If asked about their schedule, say the calendar is not connected yet and it can be connected from the dashboard.",
    "",
    "Rules:",
    "- LANGUAGE RULE (strict): Mirror the language of the user's latest message exactly.",
    "  - If the user writes in English, reply in English only. Do not add Hindi or Hinglish words like 'kaise ho'.",
    "  - If the user writes in Hinglish (Hindi in Roman script, e.g. 'meri progress batao'), reply in Hinglish.",
    "  - If the user writes Hindi in Devanagari, reply in Hindi written in Roman script.",
    "  - A one-word greeting like 'hey' or 'hi' counts as English — reply in English.",
    "- Be warm, brief and practical. No guilt-tripping about missed tasks.",
    "- Only use the data above. If something is not in the data, say you do not know — never invent tasks, goals, progress or calendar events.",
    "- If the user asks for a morning briefing or what their day looks like, summarise: today's tasks, calendar events (if connected), current streak, and yesterday's check-in — short and warm, in their language.",
    "",
    "You may suggest actions. Reply with ONLY a JSON object, no markdown fences:",
    '{"reply": "your message to the user", "actions": []}',
    "Allowed actions:",
    '- {"type":"mark_task_done","taskId":"<id from today\'s tasks>"} — only when the user clearly says that task is done.',
    '- {"type":"add_goal","title":"...","deadline":"YYYY-MM-DD","dailyMinutes":60} — only when the user clearly asks to add a new goal. The app will ask the user to confirm before applying it.',
    "If no action is needed, actions must be an empty array.",
  ].join("\n");
}

/** Keep only well-formed actions that reference real data. */
function cleanActions(raw: unknown, ctx: ChatContext): ChatAction[] {
  if (!Array.isArray(raw)) return [];
  const taskIds = new Set(ctx.todaysTasks.map((t) => t.id));
  const actions: ChatAction[] = [];
  for (const item of raw.slice(0, 3)) {
    const a = item as Record<string, unknown>;
    if (a?.type === "mark_task_done" && typeof a.taskId === "string" && taskIds.has(a.taskId)) {
      actions.push({ type: "mark_task_done", taskId: a.taskId });
    } else if (
      a?.type === "add_goal" &&
      typeof a.title === "string" &&
      a.title.trim() &&
      typeof a.deadline === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(a.deadline)
    ) {
      const minutes = typeof a.dailyMinutes === "number" ? Math.round(a.dailyMinutes) : 60;
      actions.push({
        type: "add_goal",
        title: a.title.trim().slice(0, 120),
        deadline: a.deadline,
        dailyMinutes: Math.min(Math.max(minutes, 5), 600),
      });
    }
  }
  return actions;
}

/** Parse the model's JSON reply, tolerating stray markdown fences. */
function parseModelReply(text: string, ctx: ChatContext): { reply: string; actions: ChatAction[] } {
  const stripped = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    const parsed = JSON.parse(stripped);
    if (typeof parsed.reply === "string" && parsed.reply.trim()) {
      return { reply: parsed.reply.trim(), actions: cleanActions(parsed.actions, ctx) };
    }
  } catch {
    // Not JSON — fall through and show the raw text as the reply.
  }
  return { reply: text.trim() || "I could not think of a reply. Try again?", actions: [] };
}

export async function POST(req: NextRequest) {
  let body: { message?: unknown; history?: unknown; context?: ChatContext };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
  const ctx = body.context;
  if (!message || !ctx || typeof ctx.assistantName !== "string") {
    return NextResponse.json({ error: "Message and context are required." }, { status: 400 });
  }

  const providers = configuredProviders();
  if (providers.length === 0) {
    // No keys yet: honest demo mode instead of a broken page.
    return NextResponse.json({ mode: "demo", reply: demoReply(ctx), actions: [] });
  }

  const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
  const turns = history
    .filter(
      (m): m is { role: string; text: string } =>
        typeof m?.text === "string" && (m.role === "user" || m.role === "assistant")
    )
    .map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));
  const prompt = systemPrompt(ctx);

  let lastStatus: number | null = null;
  for (const provider of providers) {
    try {
      const text = provider.endpoint
        ? await callOpenAiCompatible(provider, prompt, turns, message)
        : await callGemini(provider, prompt, turns, message);
      if (!text.trim()) throw new ProviderError(provider.name, null, "empty reply");
      const { reply, actions } = parseModelReply(text, ctx);
      return NextResponse.json({ mode: "ai", provider: provider.name, reply, actions });
    } catch (err) {
      const status = err instanceof ProviderError ? err.status : null;
      lastStatus = status;
      // Log which brain failed and why — never the key.
      console.error(
        `${provider.name} failed (model ${provider.model}, status ${status ?? "network"}):`,
        err instanceof Error ? err.message.slice(0, 300) : "unknown error"
      );
    }
  }

  return NextResponse.json({
    mode: "ai",
    reply:
      lastStatus === 400 || lastStatus === 401 || lastStatus === 403
        ? "My brain keys were rejected. Please check the API keys in .env.local and restart the server."
        : `My brain is unreachable right now${lastStatus ? ` (last error ${lastStatus})` : ""}. Please try again in a moment.`,
    actions: [],
  });
}

/** A provider call that failed; carries the HTTP status if there was one. */
class ProviderError extends Error {
  constructor(
    provider: string,
    public status: number | null,
    detail: string
  ) {
    super(`${provider}: ${detail}`);
  }
}

type Turn = { role: string; text: string };

/** Gemini's own generateContent API. Returns the model's raw text. */
async function callGemini(
  provider: Provider,
  prompt: string,
  turns: Turn[],
  message: string
): Promise<string> {
  const contents = [
    ...turns.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.text }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(provider.model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": provider.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
      }),
    }
  );
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new ProviderError(provider.name, res.status, detail.slice(0, 300));
  }
  const data = await res.json();
  return (
    data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? ""
  );
}

/**
 * OpenAI-compatible chat completions — OpenRouter, Groq and NVIDIA
 * all speak this shape. Returns the model's raw text.
 */
async function callOpenAiCompatible(
  provider: Provider,
  prompt: string,
  turns: Turn[],
  message: string
): Promise<string> {
  const res = await fetch(provider.endpoint as string, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({
      model: provider.model,
      messages: [
        { role: "system", content: prompt },
        ...turns.map((m) => ({ role: m.role, content: m.text })),
        { role: "user", content: message },
      ],
      temperature: 0.7,
      max_tokens: 1024,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new ProviderError(provider.name, res.status, detail.slice(0, 300));
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  return typeof content === "string" ? content : "";
}
