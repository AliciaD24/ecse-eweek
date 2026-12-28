import { Sprout } from "@/components/Sprout";

const STARS = [
  [12, 22, 1], [38, 61, 0.7], [64, 14, 0.8], [91, 44, 1.2], [118, 78, 0.7], [140, 20, 0.7],
  [166, 52, 0.9], [189, 12, 1.1], [214, 36, 0.7], [243, 18, 0.8], [262, 58, 1], [287, 30, 0.7],
] as const;

/** Night sky over a rusty horizon with the boot plant. Decorative only. */
export function HeroScene({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none overflow-hidden ${className}`} aria-hidden>
      <svg viewBox="0 0 300 140" preserveAspectRatio="xMaxYMax slice" className="absolute inset-0 h-full w-full">
        {STARS.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#c9d6ee" opacity={0.75} />
        ))}
        <ellipse cx="220" cy="196" rx="190" ry="76" fill="#5b3a1e" />
        <ellipse cx="250" cy="204" rx="170" ry="72" fill="#7a4a1f" />
      </svg>
      <Sprout className="absolute bottom-4 right-[18%] h-16 w-16" />
    </div>
  );
}
