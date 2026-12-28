/**
 * plan.ts — The "brain" that breaks a goal into daily tasks.
 *
 * ============================================================
 * PHASE 1: Rule-based generator (no AI, no API key)
 * ============================================================
 * We look for keywords in the goal title to decide what kind of
 * goal it is (coding / fitness / study / language / generic), then
 * spread that type's task templates across the days.
 * The plan has 3 parts: basics first, practice in the middle,
 * revision/project at the end.
 *
 * ============================================================
 * PHASE 2: The Gemini API plugs in here
 * ============================================================
 * Then this function becomes an API call. The prompt will look like:
 *
 *   "User goal: {title}, deadline: {deadline}, time per day:
 *    {dailyMinutes} minutes. Break this into daily tasks. Return
 *    only JSON: [{date, title, estimated_minutes}]. Each day's task
 *    must be small and specific — not 'learn React', but something
 *    like 'build a counter app with useState'."
 *
 * Note: the function name and return type (Task[]) stay the same;
 * only the method inside changes. That is why the pages never
 * need to be rewritten.
 */

import { Goal, Task, uid } from "./types";
import { addDays, daysBetween, todayISO } from "./dates";

/** Guess the goal type from keywords in the title. */
type GoalKind = "coding" | "fitness" | "study" | "language" | "generic";

function detectKind(title: string): GoalKind {
  const t = title.toLowerCase();
  if (/(react|code|coding|javascript|python|java|web|app|programming|next|html|css)/.test(t))
    return "coding";
  if (/(gym|fitness|weight|muscle|run|running|yoga|exercise|workout)/.test(t))
    return "fitness";
  if (/(exam|study|maths|physics|chemistry|board|semester|syllabus)/.test(t))
    return "study";
  if (/(english|speaking|hindi|language|vocabulary)/.test(t)) return "language";
  return "generic";
}

/**
 * Task templates for each type, in 3 phases.
 * {goal} is replaced with the goal title.
 */
const TEMPLATES: Record<GoalKind, { basics: string[]; practice: string[]; finish: string[] }> = {
  coding: {
    basics: [
      "Learn the basics: list the core concepts behind {goal} and study the first one",
      "Type out a small example yourself and run it — no copy-paste",
      "Rewrite what you learned yesterday from memory, without looking",
      "Watch one tutorial and code along with it, taking notes",
    ],
    practice: [
      "Build a mini feature that uses yesterday's concept",
      "Deliberately introduce a bug in old code, then find and fix it yourself",
      "Solve 5 short practice problems on today's topic",
      "Clean up your code: better names, helpful comments",
    ],
    finish: [
      "Build a small project that uses everything learned so far",
      "Show the project to a friend / push it to GitHub",
      "List the topics that still feel weak and revise one of them",
      "Final revision: read through all your notes once and plan what's next",
    ],
  },
  fitness: {
    basics: [
      "Start light: 20-minute walk + stretching, focus on form",
      "Write today's workout plan and do the first session",
      "Plan a protein-rich meal and keep a water bottle with you",
      "Prepare for tomorrow's workout: lay out clothes and pick the place",
    ],
    practice: [
      "Do the full workout session and note your sets and reps",
      "Try one more rep or 5 more minutes than yesterday",
      "Cardio day: brisk walk / cycling, focus on your breathing",
      "Check your form: watch your technique in a mirror or on video",
    ],
    finish: [
      "Repeat your best session and compare your progress",
      "Note your weight / measurements and compare with day one",
      "Plan next week's workouts",
      "Light recovery session + plan a full night's sleep",
    ],
  },
  study: {
    basics: [
      "Split the syllabus into topics and pick the most important one first",
      "Study the first topic and write a summary in your own words",
      "Solve 10 questions on yesterday's topic without looking at notes",
      "Make a one-page cheat sheet of formulas / key points",
    ],
    practice: [
      "Take a past paper / mock test against the clock",
      "List your mistakes and write down why each one happened",
      "Re-study your weakest topic, then attempt questions on it",
      "Teach one topic to a friend — explaining it makes it stick",
    ],
    finish: [
      "Do one fast revision pass over the whole syllabus",
      "Try to recall the cheat sheet without looking at it",
      "One final mock test, in real exam conditions",
      "Light revision, then sleep early — let your brain rest",
    ],
  },
  language: {
    basics: [
      "Learn 10 new words and write a sentence with each one",
      "Read aloud for 5 minutes and record your voice",
      "Watch a short video and repeat 5 lines from it",
      "Recall yesterday's words without looking",
    ],
    practice: [
      "Talk to yourself in this language for 10 minutes — topic: my day",
      "Write one paragraph and find your own mistakes",
      "Chat with a friend in this language for 10 minutes",
      "Listen to your recording and note 3 pronunciation mistakes",
    ],
    finish: [
      "Speak for 2 minutes without stopping, record it, compare with day one",
      "Revise all the words you have learned in one list",
      "Prepare a short story / speech",
      "Final practice + plan what the next level looks like",
    ],
  },
  generic: {
    basics: [
      "Break {goal} into small parts and start the first part today",
      "Continue yesterday's work — finish whatever was stuck first",
      "Find one good resource on this topic and take notes",
      "Write down your progress so far: what's done, what's left",
    ],
    practice: [
      "Do today's hardest part first, then the easy part",
      "Improve yesterday's work — make one thing better",
      "Do a full focus session with your phone away",
      "Explain what you learned to someone, or write it down",
    ],
    finish: [
      "Finish the remaining work — don't start anything new",
      "Check the whole thing once and fix the mistakes",
      "Add the final touches and show the result to someone",
      "Review: what did you learn, and what is the next goal?",
    ],
  },
};

/**
 * Generate daily tasks from today until the deadline.
 * One day = one task. If the deadline is far away, cap at 90 days.
 */
export function generateTasks(goal: Goal): Task[] {
  const today = todayISO();
  const totalDays = Math.min(Math.max(daysBetween(today, goal.deadline) + 1, 1), 90);
  const templates = TEMPLATES[detectKind(goal.title)];

  const tasks: Task[] = [];
  for (let day = 0; day < totalDays; day++) {
    // Plan phase: first 30% basics, middle 50% practice, last 20% finish
    const progress = totalDays === 1 ? 1 : day / (totalDays - 1);
    const pool =
      progress < 0.3 ? templates.basics : progress < 0.8 ? templates.practice : templates.finish;
    const template = pool[day % pool.length];

    tasks.push({
      id: uid(),
      goalId: goal.id,
      title: template.replace("{goal}", goal.title),
      date: addDays(today, day),
      status: "pending",
      estimatedMinutes: goal.dailyMinutes,
    });
  }
  return tasks;
}

/**
 * Feedback for a check-in (rule-based in Phase 1).
 * In Phase 2 this also becomes an AI prompt: "no guilt-tripping;
 * if tasks were missed, make tomorrow's task smaller."
 */
export function checkinFeedback(completed: number, total: number, mood: number): string {
  if (total === 0) return "There were no tasks today. Shall we set a small goal for tomorrow?";
  const ratio = completed / total;
  if (ratio === 1 && mood >= 4)
    return "A complete day and a great mood. Keep this going — tomorrow's plan is ready.";
  if (ratio === 1)
    return "All tasks done, even with a low mood. That is consistency. Rest now.";
  if (ratio >= 0.5)
    return `${completed}/${total} tasks done — more than half. The rest has been adjusted into tomorrow's plan; no guilt.`;
  if (completed > 0)
    return `Only ${completed}/${total} done — that's okay. Tomorrow's task will be smaller so the momentum comes back.`;
  return "Nothing got done today — it happens. Tomorrow we keep just one smallest task, and start from there.";
}
