/** Small seedling-in-a-boot motif (WALL-E 2027 accent). Decorative only. */
export function Sprout({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false">
      {/* boot */}
      <path
        d="M7 14h6v4.2c0 .4.3.8.8.8H18a2 2 0 0 1 2 2v1H5.5a.5.5 0 0 1-.5-.5V15a1 1 0 0 1 1-1z"
        fill="var(--color-rust)"
        opacity="0.9"
      />
      <path d="M5 20h15" stroke="var(--color-steel)" strokeWidth="1" />
      {/* stem */}
      <path d="M10 14V8.5" stroke="var(--color-sprout)" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      {/* leaves */}
      <path d="M10 9.5C10 6.5 7.5 5 5 5.2 5 8 7 9.8 10 9.5z" fill="var(--color-accent)" />
      <path d="M10 8c0-2.8 2.4-4.6 5.2-4.4C15.2 6.4 13 8.2 10 8z" fill="var(--color-sprout)" />
    </svg>
  );
}
