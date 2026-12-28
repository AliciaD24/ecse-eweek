"use client";

export type PreparedMedia = { file: File; kind: "image" | "video" };

export type ProgressFn = (label: string, fraction: number | null) => void;

const PASSTHROUGH_IMAGE = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Photos → JPEG, max 1600px, ~1 MB via browser-image-compression. */
export async function compressImage(file: File, onProgress?: ProgressFn): Promise<File> {
  const { default: imageCompression } = await import("browser-image-compression");
  onProgress?.("Compressing photo", 0);
  try {
    const out = await imageCompression(file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 1600,
      fileType: "image/jpeg",
      initialQuality: 0.82,
      useWebWorker: true,
      onProgress: (p: number) => onProgress?.("Compressing photo", p / 100),
    });
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([out], name, { type: "image/jpeg" });
  } catch (err) {
    // HEIC or unsupported decode: let the server reject unsupported types.
    if (PASSTHROUGH_IMAGE.has(file.type)) return file;
    throw err;
  }
}

/** Videos → up to 1080p H.264 MP4 (AAC audio) via mediabunny + WebCodecs. */
export async function compressVideo(file: File, onProgress?: ProgressFn): Promise<File> {
  const mb = await import("mediabunny");
  onProgress?.("Preparing video", null);

  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  const target = new mb.BufferTarget();
  const output = new mb.Output({
    format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }),
    target,
  });

  const conversion = await mb.Conversion.init({
    input,
    output,
    video: (track) => {
      const w = track.displayWidth;
      const h = track.displayHeight;
      const shortSide = Math.min(w, h);
      const opts: import("mediabunny").ConversionVideoOptions = {
        codec: "avc",
        bitrate: shortSide > 720 ? 3_000_000 : 1_400_000,
        frameRate: 30,
        forceTranscode: true,
      };
      if (shortSide > 1080) {
        const scale = 1080 / shortSide;
        const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
        opts.width = even(w);
        opts.height = even(h);
        opts.fit = "fill";
      }
      return opts;
    },
    audio: { codec: "aac", bitrate: 96_000 },
  });

  if (!conversion.isValid) {
    throw new Error(
      "This browser can't re-encode that video. Try a shorter clip or paste a Google Drive / YouTube link instead.",
    );
  }

  conversion.onProgress = (p) => onProgress?.("Compressing video", p);
  await conversion.execute();

  if (!target.buffer) throw new Error("Video compression produced no output.");
  const name = file.name.replace(/\.[^.]+$/, "") + ".mp4";
  return new File([target.buffer], name, { type: "video/mp4" });
}

export async function prepareMedia(file: File, onProgress?: ProgressFn): Promise<PreparedMedia> {
  if (file.type.startsWith("video/")) {
    try {
      return { file: await compressVideo(file, onProgress), kind: "video" };
    } catch (err) {
      // Small MP4s can still go up untouched if WebCodecs is unavailable.
      if (file.type === "video/mp4" && file.size <= 100 * 1024 * 1024) {
        return { file, kind: "video" };
      }
      throw err;
    }
  }
  if (file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name)) {
    return { file: await compressImage(file, onProgress), kind: "image" };
  }
  throw new Error(`Unsupported file type: ${file.type || file.name}`);
}

export type UploadedMedia = {
  key: string;
  url: string;
  kind: "image" | "video";
  contentType: string;
  size: number;
};

/** Ask our route handler for a presigned URL, then PUT the bytes straight to R2. */
export async function uploadToR2(
  endpoint: "/api/scunts/upload-url" | "/api/gallery/upload-url",
  file: File,
  auth: { accessCode: string; honeypot: string },
  onProgress?: ProgressFn,
): Promise<UploadedMedia> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contentType: file.type,
      size: file.size,
      accessCode: auth.accessCode,
      website: auth.honeypot,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    uploadUrl?: string;
    key?: string;
    publicUrl?: string;
    error?: string;
  };
  if (!res.ok || !data.uploadUrl || !data.key || !data.publicUrl) {
    throw new Error(data.error ?? "Could not start upload.");
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", data.uploadUrl!);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.("Uploading", e.loaded / e.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Upload failed (${xhr.status}).`));
    xhr.onerror = () => reject(new Error("Upload failed (network/CORS)."));
    xhr.send(file);
  });

  return {
    key: data.key,
    url: data.publicUrl,
    kind: file.type.startsWith("video/") ? "video" : "image",
    contentType: file.type,
    size: file.size,
  };
}
