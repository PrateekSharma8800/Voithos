/**
 * privacy/page.tsx — Voithos privacy policy, in plain English.
 *
 * This page is also the URL used in the Google OAuth consent
 * screen, so it says exactly what the app does with data —
 * nothing more, nothing less.
 */

import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy — Voithos",
  description: "How Voithos handles your data: account, goals, tasks, check-ins and chat.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="Voithos is a personal AI assistant that helps you set goals, plan daily tasks and track your progress. This page explains, honestly and in plain words, what data it touches and why."
      sections={[
        {
          heading: "What we collect",
          paragraphs: [
            "If you log in, we collect your account email address — either from Google sign-in or from the email magic link you request. We never see or store your Google password.",
            "The content you create in Voithos: your goals, daily tasks, evening check-ins, streak, and your settings (the name you give your assistant and your own name).",
            "Your chat messages with your assistant, so it can reply to you.",
          ],
        },
        {
          heading: "Where your data lives",
          paragraphs: [
            "When you are logged in, your goals, tasks, check-ins and settings are stored in Supabase (our database provider) under your account only. Row Level Security is enabled on every table, which means your rows can only be read or changed by your account — other users cannot see them.",
            "In local mode (no login), everything stays in your browser's local storage on your own device. Nothing is sent to a server except chat messages, described below. Chat history is also kept in your browser.",
          ],
        },
        {
          heading: "Chat and AI providers",
          paragraphs: [
            "To answer you, your chat message — along with a summary of your goals, today's tasks, streak and recent check-ins, so replies are about you and not generic — is sent to an AI provider. Depending on how this copy of Voithos is configured, that provider is one of Google Gemini, OpenRouter, Groq or NVIDIA. Their own privacy policies apply to that processing.",
            "Please do not share passwords, financial details or other highly sensitive information in chat.",
          ],
        },
        {
          heading: "Google Calendar (optional)",
          paragraphs: [
            "If you tap Connect Google Calendar, Voithos asks Google for read-only access to your calendar so it can show today's events in your morning briefing and answer questions about your day in chat. Events are read live from Google each time and are never stored in our database or your browser storage. The short-lived Google access token is kept only in your browser tab's session storage and is forgotten when you close the tab. Voithos can never create, edit or delete calendar events.",
          ],
        },
        {
          heading: "Reminder emails (optional)",
          paragraphs: [
            "If you turn on the morning briefing email in Settings, we use your account email address to send you one short email a day with your tasks and streak. Sending is handled by Resend, our email provider. You can turn reminders off in Settings at any time, and we store only your chosen time, timezone and the date of the last email sent, so you are never emailed twice in a day.",
          ],
        },
        {
          heading: "What we never do",
          paragraphs: [
            "We do not sell your data. We do not show ads. We do not use advertising or cross-site tracking cookies. Your data is used only to run Voithos for you.",
          ],
        },
        {
          heading: "Deleting your data",
          paragraphs: [
            "You can delete goals and tasks inside the app at any time. To delete your whole account and all data stored under it, email prateeksharma.uni@gmail.com from your account email address and we will delete it. In local mode, clearing your browser's site data removes everything stored on your device.",
          ],
        },
        {
          heading: "Changes and contact",
          paragraphs: [
            "Voithos is a personal project under active development, so this policy may change as features are added. The date at the top always shows the latest version. Questions about privacy: prateeksharma.uni@gmail.com.",
          ],
        },
      ]}
    />
  );
}
