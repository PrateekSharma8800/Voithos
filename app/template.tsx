/**
 * template.tsx — Wraps every page and remounts on navigation,
 * which replays the page-enter fade/rise animation each time
 * you move between Dashboard, Goals, Check-in, and Settings.
 */

export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
