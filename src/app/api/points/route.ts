import { NextResponse } from "next/server";
import { getScores } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET() {
  const { data, error } = await getScores();
  return NextResponse.json(
    { entries: data, error },
    { headers: { "Cache-Control": "no-store" } },
  );
}
