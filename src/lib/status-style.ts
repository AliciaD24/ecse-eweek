import type { SubmissionStatus } from "@/lib/types";

/** Badge colours: pending amber, approved green, sent-to-coords blue, rejected red. */
export const SUBMISSION_STATUS_STYLE: Record<SubmissionStatus, string> = {
  pending: "text-warn border-warn/50 bg-warn/10",
  approved: "text-good border-good/50 bg-good/10",
  sent_to_coords: "text-info border-info/50 bg-info/10",
  rejected: "text-bad border-bad/50 bg-bad/10",
};
