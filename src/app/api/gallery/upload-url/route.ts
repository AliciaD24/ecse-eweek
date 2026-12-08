import type { NextRequest } from "next/server";
import { handleUploadUrl } from "@/lib/upload-gate";

export async function POST(req: NextRequest) {
  return handleUploadUrl(req, "gallery");
}
