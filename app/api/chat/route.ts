/**
 * app/api/chat/route.ts — The Phase 2 brain, server side only.
 *
 * The browser POSTs { message, history, context } here. This route
 * calls the Gemini API with the key from the GEMINI_API_KEY
 * environment variable. The key never reaches the browser and is
 * never hard-coded. Without a key, the route answers in a clearly
 * labelled demo mode so the chat page can still be tested.
 *
 * Response shape: { mode: "ai" | "demo", reply: string, actions: ChatAction[] }
 */

import { NextRequest, NextResponse } from "next/server";
import { ChatAction, ChatContext, demoReply } from "@/lib/chat";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";

/** GET: lets the chat page show whether the brain is connected. */
export async function GET() {
  return NextResponse.json({ configured: Boolean(process.env.GEMINI_API_KEY) });
}

function systemPrompt(ctx: ChatContext): string {
  return [
    `You are ${ctx.assistantName}, the personal AI assistant inside Voithos, talking to ${ctx.userName}.`,
    `Today is ${ctx.today}. Current streak: ${ctx.streak} days.`,
    `Active goals: ${JSON.stringify(ctx.goals)}`,
    `Today's tasks (id, title, status): ${JSON.stringify(ctx.todaysTasks)}`,
    `Recent check-ins: ${JSON.stringify(ctx.recentCheckins)}`,
    "",
    "Rules:",
    "- LANGUAGE RULE (strict): Mirror the language of the user's latest message exactly.",
    "  - If the user writes in English, reply in English only. Do not add Hindi or Hinglish words like 'kaise ho'.",
    "  - If the user writes in Hinglish (Hindi in Roman script, e.g. 'meri progress batao'), reply in Hinglish.",
    "  - If the user writes Hindi in Devanagari, reply in Hindi written in Roman script.",
    "  - A one-word greeting like 'hey' or 'hi' counts as English — reply in English.",
    "- Be warm, brief and practical. No guilt-tripping about missed tasks.",
    "- Only use the data above. If something is not in the data, say you do not know — never invent tasks, goals or progress.",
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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    // No key yet: honest demo mode instead of a broken page.
    return NextResponse.json({ mode: "demo", reply: demoReply(ctx), actions: [] });
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
  const contents = [
    ...history
      .filter(
        (m): m is { role: string; text: string } =>
          typeof m?.text === "string" && (m.role === "user" || m.role === "assistant")
      )
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.text.slice(0, 2000) }],
      })),
    { role: "user", parts: [{ text: message }] },
  ];

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt(ctx) }] },
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
        }),
      }
    );

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error(`Gemini API error ${res.status} (model ${model}):`, detail.slice(0, 500));
      return NextResponse.json(
        {
          mode: "ai",
          reply:
            res.status === 400 || res.status === 403
              ? "My brain key was rejected. Please check GEMINI_API_KEY in .env.local and restart the server."
              : `My brain is unreachable right now (Gemini error ${res.status}). Please try again in a moment.`,
          actions: [],
        },
        { status: 200 }
      );
    }

    const data = await res.json();
    const text: string =
      data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    const { reply, actions } = parseModelReply(text, ctx);
    return NextResponse.json({ mode: "ai", reply, actions });
  } catch {
    return NextResponse.json({
      mode: "ai",
      reply: "My brain is unreachable right now. Please try again in a moment.",
      actions: [],
    });
  }
}
