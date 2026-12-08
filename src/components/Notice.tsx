export function Notice({
  children,
  tone = "info",
}: {
  children: React.ReactNode;
  tone?: "info" | "error" | "success";
}) {
  const color =
    tone === "error"
      ? "border-bad/40 text-bad"
      : tone === "success"
        ? "border-good/40 text-good"
        : "border-info/40 text-info";
  return <div className={`rounded-lg border px-3 py-2 text-sm ${color}`}>{children}</div>;
}
