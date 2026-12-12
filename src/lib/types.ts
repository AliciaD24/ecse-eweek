export type EventRow = {
  id: string;
  title: string;
  short_description: string;
  long_description: string;
  access_info: string;
  captain_notes: string;
  location: string;
  starts_at: string;
  ends_at: string;
  categories: string[];
  setting: EventSetting;
  alcohol: EventAlcohol;
};

/** '' means not specified. */
export type EventSetting = "" | "indoor" | "outdoor" | "both";
export type EventAlcohol = "" | "drinking" | "non_drinking";
export const EVENT_SETTINGS: EventSetting[] = ["", "indoor", "outdoor", "both"];
export const EVENT_ALCOHOL: EventAlcohol[] = ["", "drinking", "non_drinking"];

export type EventCategory = { id: string; name: string; color: string };

export type Captain = {
  id: string;
  name: string;
  role_label: string;
  messenger_url: string;
};

export type EventCaptainLink = { event_id: string; captain_id: string };

export type EventWithCaptains = EventRow & { captains: Captain[] };

export type DeliverableStatus =
  | "not_started"
  | "in_progress"
  | "needs_help"
  | "submitted"
  | "complete";

export type Deliverable = {
  id: string;
  title: string;
  description: string;
  status: DeliverableStatus;
  due_at: string | null;
  owner_note: string;
  sort_order: number;
  updated_at: string;
};

export type ScuntSection = {
  key: string;
  label: string;
  prefix: string;
  sort_order: number;
};

export type ScuntTask = {
  id: string;
  section_key: string;
  text: string;
  note: string;
  points: number;
  sort_order: number;
};

/** A task with its computed prompt code (e.g. "G1"). */
export type ScuntPrompt = ScuntTask & { code: string; section_label: string };

export type MediaItem = {
  key: string;
  url: string;
  kind: "image" | "video";
  contentType: string;
  size: number;
};

export type SubmissionStatus =
  | "pending"
  | "approved"
  | "sent_to_coords"
  | "rejected";

export type ScuntSubmission = {
  id: string;
  task_id: string | null;
  submitter_name: string;
  caption: string;
  media: MediaItem[];
  external_url: string;
  status: SubmissionStatus;
  points_awarded: number;
  is_peak: boolean;
  review_comment: string;
  created_at: string;
};

export type GalleryItem = {
  id: string;
  uploader_name: string;
  caption: string;
  event_id: string | null;
  storage_key: string;
  media_url: string;
  kind: "image" | "video";
  content_type: string;
  size_bytes: number;
  created_at: string;
};

export type ScoreEntry = {
  id: string;
  event_id: string | null;
  source_label: string;
  points: number;
  note: string;
  awarded_at: string;
};

export type AppSettings = {
  id: string;
  scunts_closes_at: string | null;
  updated_at: string;
};

export type EventSignup = {
  id: string;
  event_id: string;
  participant_name: string;
  note: string;
  created_at: string;
};

export const SUBMISSION_STATUSES: SubmissionStatus[] = [
  "pending",
  "approved",
  "sent_to_coords",
  "rejected",
];

export const DELIVERABLE_STATUSES: DeliverableStatus[] = [
  "not_started",
  "in_progress",
  "needs_help",
  "submitted",
  "complete",
];
