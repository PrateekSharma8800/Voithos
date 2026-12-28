/**
 * Orb.tsx — The assistant's face.
 *
 * A breathing, glowing core with HUD rings orbiting it in
 * opposite directions (pure CSS animations from globals.css —
 * no libraries). In Phase 4 this becomes the voice interface:
 * it will pulse while the assistant listens and speaks.
 *
 * Usage: <Orb size={160} /> for the landing hero,
 *        <Orb size={72} />  for the dashboard presence.
 */

export default function Orb({ size = 140 }: { size?: number }) {
  return (
    <div
      className="orb-wrap"
      style={{ width: size, height: size }}
      role="img"
      aria-label="Assistant orb"
    >
      <div className="orb-halo" />
      <div className="orb-ring orb-ring-c" />
      <div className="orb-ring orb-ring-b" />
      <div className="orb-ring orb-ring-a" />
      <div className="orb-core" style={{ width: size * 0.72, height: size * 0.72 }} />
    </div>
  );
}
