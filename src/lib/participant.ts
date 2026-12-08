"use client";

import { useCallback, useSyncExternalStore } from "react";

export type ParticipantProfile = {
  participant_name: string;
  messenger_handle: string;
  team_access_code: string;
};

const KEY = "ecse_eweek_participant_v1";
const EMPTY: ParticipantProfile = {
  participant_name: "",
  messenger_handle: "",
  team_access_code: "",
};

let cachedRaw: string | null = null;
let cachedValue: ParticipantProfile = EMPTY;
const listeners = new Set<() => void>();

function read(): ParticipantProfile {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<ParticipantProfile>) : {};
    cachedValue = {
      participant_name: String(parsed.participant_name ?? ""),
      messenger_handle: String(parsed.messenger_handle ?? ""),
      team_access_code: String(parsed.team_access_code ?? ""),
    };
  } catch {
    cachedValue = EMPTY;
  }
  return cachedValue;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Participant details persisted in localStorage (no accounts). */
export function useParticipantProfile() {
  const profile = useSyncExternalStore(subscribe, read, () => EMPTY);
  const save = useCallback((patch: Partial<ParticipantProfile>) => {
    const next = { ...read(), ...patch };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // storage may be unavailable (private mode); ignore
    }
    listeners.forEach((l) => l());
  }, []);
  return [profile, save] as const;
}
