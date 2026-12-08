"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CaptainLogin() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/captains/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Login failed.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card mx-auto mt-10 max-w-sm space-y-4 p-6">
      <div>
        <h1 className="text-xl font-black">Captains Workspace</h1>
        <p className="text-sm text-muted">Enter the shared captain PIN.</p>
      </div>
      <div>
        <label htmlFor="pin">Captain PIN</label>
        <input
          id="pin"
          type="password"
          autoComplete="current-password"
          required
          value={pin}
          onChange={(e) => setPin(e.target.value)}
        />
      </div>
      {error && <p className="text-sm text-bad">{error}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? "Checking…" : "Enter"}
      </button>
    </form>
  );
}
