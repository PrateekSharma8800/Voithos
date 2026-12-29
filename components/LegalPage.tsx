/**
 * LegalPage.tsx — Shared shell for the Privacy and Terms pages.
 * Keeps both pages in the same futuristic glass-panel style as
 * the rest of Voithos, with readable plain-English text.
 */

import Link from "next/link";
import Orb from "@/components/Orb";

export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

export default function LegalPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <div className="mx-auto max-w-3xl pt-6">
      <div className="flex flex-col items-center text-center">
        <Orb size={90} />
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">
          <span className="text-glow">{title}</span>
        </h1>
        <p className="mt-2 text-xs uppercase tracking-widest text-slate-500">
          Last updated: 30 December 2026
        </p>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400">{intro}</p>
      </div>

      <div className="mt-8 rounded-3xl border border-white/10 bg-panel p-6 shadow-[0_0_40px_-16px_rgba(34,211,238,0.45)] sm:p-8">
        {sections.map((section) => (
          <section key={section.heading} className="mt-7 first:mt-0">
            <h2 className="text-base font-semibold text-cyan-100">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-2 text-sm leading-relaxed text-slate-300">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <p className="mt-6 text-center text-sm text-slate-400">
        <Link href="/privacy" className="text-cyan-200 underline-offset-4 hover:underline">
          Privacy Policy
        </Link>
        {"  ·  "}
        <Link href="/terms" className="text-cyan-200 underline-offset-4 hover:underline">
          Terms of Service
        </Link>
      </p>
    </div>
  );
}
