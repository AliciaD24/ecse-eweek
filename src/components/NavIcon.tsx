const PATHS = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  schedule: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  scunts: "M9 5h11M9 12h11M9 19h11M4 5l1 1 2-2M4 12l1 1 2-2M4 19l1 1 2-2",
  gallery: "M4 7h4l2-3h4l2 3h4v12H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  points: "M4 20h16M7 20v-7M12 20V5M17 20V10",
} as const;

export type NavIconName = keyof typeof PATHS;

export function NavIcon({ name, className = "h-5 w-5" }: { name: NavIconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
