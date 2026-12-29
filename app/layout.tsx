/**
 * layout.tsx — The common frame around every page.
 * The nav bar lives here, so it appears on every page automatically.
 * The page content is rendered where {children} is.
 */

import type { Metadata } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import SyncManager from "@/components/SyncManager";

// Static metadata keeps the product name "Voithos" — the name a user
// gives their assistant lives in Settings and shows inside the app.
export const metadata: Metadata = {
  title: "Voithos — Your Personal AI Assistant",
  description:
    "Voithos breaks your goals into daily tasks, tracks your progress every day, and reviews your day each evening.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        {/* Faint HUD grid + starfield behind the whole app */}
        <div className="hud-backdrop" aria-hidden="true" />
        <Nav />
        <SyncManager />
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
