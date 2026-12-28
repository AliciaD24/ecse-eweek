"use client";

export async function captainApi<T = unknown>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  url: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 401) {
    window.location.reload();
    throw new Error("Session expired — please log in again.");
  }
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status}).`);
  return data;
}
