/** Upload limits (after client-side compression). Shared by server and client. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB (compressed client-side to ~3 Mbps at 1080p)

/** R2 free tier. Only used for the captains storage meter; uploads are not blocked. */
export const FREE_STORAGE_BYTES = 10_000_000_000;

export const MAX_IMAGE_MB = MAX_IMAGE_BYTES / (1024 * 1024);
export const MAX_VIDEO_MB = MAX_VIDEO_BYTES / (1024 * 1024);
