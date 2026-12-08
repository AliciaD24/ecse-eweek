import type { Metadata } from "next";
import { Notice } from "@/components/Notice";
import { ScuntsView } from "@/components/scunts/ScuntsView";
import { getPublicSubmissions, getScuntPrompts, getSettings, requestNow } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Scunts" };

export default async function ScuntsPage() {
  const [prompts, submissions, settings] = await Promise.all([
    getScuntPrompts(),
    getPublicSubmissions(),
    getSettings(),
  ]);
  const error = prompts.error ?? submissions.error ?? settings.error;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black">Scunts</h1>
        <p className="text-sm text-muted">
          Pick a prompt, snap the proof, submit. Multiple submissions per prompt are welcome.
        </p>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <ScuntsView
        prompts={prompts.data}
        submissions={submissions.data}
        closesAt={settings.data?.scunts_closes_at ?? null}
        serverNow={requestNow()}
      />
    </div>
  );
}
