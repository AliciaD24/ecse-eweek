/** Titles are stored as "Dodgeball: Themed name"; split them for display. */
export function splitEventTitle(title: string): { name: string; themed: string } {
  const m = title.match(/^(.+?):\s+(.+)$/);
  return m ? { name: m[1], themed: m[2] } : { name: title, themed: "" };
}
