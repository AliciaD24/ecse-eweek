import crypto from "node:crypto";
import {
  PutObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "@/lib/media-limits";

const UPLOAD_URL_TTL_SECONDS = 300; // 5 minutes

export const ALLOWED_MEDIA_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]);

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
};

export { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES };

export function mediaKindFor(contentType: string): "image" | "video" | null {
  if (!ALLOWED_MEDIA_TYPES.has(contentType)) return null;
  return contentType.startsWith("video/") ? "video" : "image";
}

export function maxBytesForKind(kind: "image" | "video"): number {
  return kind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
}

export function buildObjectKey(folder: "scunts" | "gallery", contentType: string): string {
  const ext = EXTENSIONS[contentType] ?? "";
  return `${folder}/${crypto.randomUUID()}${ext}`;
}

export function publicMediaUrl(key: string): string {
  const base = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").replace(/\/+$/, "");
  return `${base}/${key}`;
}

function getR2Client(): { client: S3Client; bucket: string } {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error(
      "R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME must all be set.",
    );
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    // Prevent AWS SDK v3 from signing a CRC32 checksum header that browser PUTs won't send.
    requestChecksumCalculation: "WHEN_REQUIRED",
  });

  return { client, bucket };
}

export async function createPresignedUpload(
  folder: "scunts" | "gallery",
  contentType: string,
): Promise<{ uploadUrl: string; key: string; publicUrl: string }> {
  const { client, bucket } = getR2Client();
  const key = buildObjectKey(folder, contentType);
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: UPLOAD_URL_TTL_SECONDS,
  });
  return { uploadUrl, key, publicUrl: publicMediaUrl(key) };
}

export async function headR2Object(
  key: string,
): Promise<{ contentType: string; size: number } | null> {
  try {
    const { client, bucket } = getR2Client();
    const res = await client.send(
      new HeadObjectCommand({ Bucket: bucket, Key: key }),
    );
    return {
      contentType: res.ContentType ?? "",
      size: res.ContentLength ?? 0,
    };
  } catch {
    return null;
  }
}

export async function deleteR2Object(key: string): Promise<void> {
  const { client, bucket } = getR2Client();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/** Total size of everything in the bucket, including files never attached to a post. */
export async function getR2Usage(): Promise<{ bytes: number; videos: number; photos: number }> {
  const { client, bucket } = getR2Client();
  const usage = { bytes: 0, videos: 0, photos: 0 };
  let token: string | undefined;
  do {
    const page = await client.send(
      new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }),
    );
    for (const obj of page.Contents ?? []) {
      usage.bytes += obj.Size ?? 0;
      if (/\.(mp4|mov)$/.test(obj.Key ?? "")) usage.videos += 1;
      else usage.photos += 1;
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return usage;
}

/** True when `key` looks like an object key this app issued under `folder`. */
export function isOwnedObjectKey(folder: "scunts" | "gallery", key: unknown): key is string {
  return (
    typeof key === "string" &&
    new RegExp(
      `^${folder}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp|mp4|mov)$`,
    ).test(key)
  );
}

/**
 * Presigned GET that forces a download with a friendly filename. File bytes
 * stream straight from R2 to the browser, never through Next.js.
 */
export async function createPresignedDownload(
  key: string,
  fileName: string,
  expiresIn = 300,
): Promise<string> {
  const { client, bucket } = getR2Client();
  const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, "_");
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeName}"`,
    }),
    { expiresIn },
  );
}
