import type {
  AppSettings,
  Captain,
  Deliverable,
  EventCaptainLink,
  EventCategory,
  EventRow,
  GalleryItem,
  ScoreEntry,
  ScuntPrompt,
  ScuntSection,
} from "@/lib/types";

export type CaptainData = {
  events: EventRow[];
  categories: EventCategory[];
  captains: Captain[];
  links: EventCaptainLink[];
  counts: Record<string, number>;
  deliverables: Deliverable[];
  scores: ScoreEntry[];
  sections: ScuntSection[];
  prompts: ScuntPrompt[];
  settings: AppSettings | null;
  gallery: GalleryItem[];
};
