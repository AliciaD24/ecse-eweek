"use client";

import { useState } from "react";
import type { MediaItem } from "@/lib/types";

function externalLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.includes("youtube") || host === "youtu.be") return "Watch on YouTube";
    if (host.includes("drive.google")) return "Open in Google Drive";
    return `Open ${host}`;
  } catch {
    return "Open link";
  }
}

/** Swipeable media carousel with optional external (Drive/YouTube) link. */
export function ProofMedia({ media, externalUrl }: { media: MediaItem[]; externalUrl?: string }) {
  const [index, setIndex] = useState(0);
  const item = media[index];

  return (
    <div className="space-y-2">
      {item && (
        <div className="relative overflow-hidden rounded-xl bg-black">
          {item.kind === "video" ? (
            <video
              key={item.key}
              src={item.url}
              controls
              playsInline
              preload="metadata"
              className="aspect-square w-full object-contain"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={item.key}
              src={item.url}
              alt="Scunt proof"
              loading="lazy"
              className="aspect-square w-full object-contain"
            />
          )}
          {media.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous"
                onClick={() => setIndex((i) => (i - 1 + media.length) % media.length)}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 px-2.5 py-1 text-lg"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next"
                onClick={() => setIndex((i) => (i + 1) % media.length)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 px-2.5 py-1 text-lg"
              >
                ›
              </button>
              <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1">
                {media.map((m, i) => (
                  <span
                    key={m.key}
                    className={`h-1.5 w-1.5 rounded-full ${i === index ? "bg-accent" : "bg-white/40"}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {externalUrl && (
        <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="btn w-full text-sm">
          ▶ {externalLabel(externalUrl)}
        </a>
      )}
    </div>
  );
}
