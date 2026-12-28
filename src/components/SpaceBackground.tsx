/** Fixed night sky behind every page: stars, a few planets. Decorative only. */

// Small seeded generator so the server and browser draw the same stars.
function makeStars(count: number) {
  let seed = 2027;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => {
    const bright = next() > 0.88;
    return {
      x: Math.round(next() * 1600),
      y: Math.round(next() * 1000),
      r: bright ? 1.7 : 0.6 + Math.round(next() * 5) / 10,
      opacity: bright ? 0.9 : 0.3 + Math.round(next() * 4) / 10,
      fill: next() > 0.85 ? "#a7e8bd" : "#d3deef",
    };
  });
}
const STARS = makeStars(190);

export function SpaceBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.fill} opacity={s.opacity} />
        ))}
      </svg>

      {/* Ringed green planet */}
      <svg viewBox="0 0 240 160" className="sky-ringed absolute -right-10 top-20 w-40 opacity-40 sm:opacity-100 sm:-right-8 sm:w-[19vw] sm:max-w-80">
        <defs>
          <clipPath id="sky-green">
            <circle cx="120" cy="80" r="46" />
          </clipPath>
        </defs>
        <g transform="rotate(-16 120 80)">
          <path d="M22 80a98 22 0 0 1 196 0" fill="none" stroke="#8a6a3f" strokeWidth="7" />
          <g clipPath="url(#sky-green)">
            <rect x="70" y="30" width="100" height="100" fill="#1f7a48" />
            <rect x="70" y="52" width="100" height="9" fill="#2a935a" />
            <rect x="70" y="74" width="100" height="14" fill="#186139" />
            <rect x="70" y="98" width="100" height="7" fill="#2a935a" />
            <circle cx="104" cy="66" r="98" fill="none" stroke="#08131f" strokeWidth="104" opacity="0.35" />
          </g>
          <path d="M22 80a98 22 0 0 0 196 0" fill="none" stroke="#b1854a" strokeWidth="7" />
        </g>
      </svg>

      {/* Rust planet with craters */}
      <svg viewBox="0 0 200 200" className="absolute -left-16 bottom-[8%] hidden w-[17vw] max-w-72 sm:block">
        <defs>
          <clipPath id="sky-rust">
            <circle cx="100" cy="100" r="92" />
          </clipPath>
        </defs>
        <g clipPath="url(#sky-rust)">
          <rect width="200" height="200" fill="#8a4f1d" />
          <circle cx="128" cy="62" r="17" fill="#6f3e15" />
          <circle cx="152" cy="112" r="10" fill="#6f3e15" />
          <circle cx="104" cy="132" r="22" fill="#6f3e15" />
          <circle cx="84" cy="50" r="8" fill="#a3622a" />
          <circle cx="72" cy="76" r="186" fill="none" stroke="#08131f" strokeWidth="200" opacity="0.32" />
        </g>
      </svg>

      {/* Small moon */}
      <svg viewBox="0 0 40 40" className="sky-moon absolute left-[6%] top-[24%] hidden w-11 lg:block">
        <circle cx="20" cy="20" r="18" fill="#7f8ea6" />
        <circle cx="14" cy="15" r="4" fill="#66748c" />
        <circle cx="25" cy="25" r="5" fill="#66748c" />
        <circle cx="26" cy="12" r="2" fill="#66748c" />
      </svg>
    </div>
  );
}
