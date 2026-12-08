import { headR2Object, isOwnedObjectKey, maxBytesForKind, mediaKindFor, publicMediaUrl } from "@/lib/r2";
import type { MediaItem } from "@/lib/types";

/**
 * Confirm each client-reported key was issued by us and actually landed in R2,
 * and rebuild metadata from R2 (never trust client-sent URLs/sizes).
 */
export async function verifyUploadedKeys(
  folder: "scunts" | "gallery",
  keys: unknown,
  maxItems: number,
): Promise<{ media: MediaItem[] } | { error: string }> {
  if (!Array.isArray(keys)) return { media: [] };
  const unique = [...new Set(keys)];
  if (unique.length > maxItems) return { error: `At most ${maxItems} files per submission.` };
  const media: MediaItem[] = [];
  for (const key of unique) {
    if (!isOwnedObjectKey(folder, key)) return { error: "Invalid media reference." };
    const head = await headR2Object(key);
    if (!head) return { error: "Upload not found — please try uploading again." };
    const kind = mediaKindFor(head.contentType);
    if (!kind || head.size <= 0 || head.size > maxBytesForKind(kind)) {
      return { error: "Uploaded file failed validation." };
    }
    media.push({ key, url: publicMediaUrl(key), kind, contentType: head.contentType, size: head.size });
  }
  return { media };
}
