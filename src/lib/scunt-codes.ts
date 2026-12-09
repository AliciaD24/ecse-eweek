import type { ScuntPrompt, ScuntSection, ScuntTask } from "@/lib/types";

/** Assign stable prompt codes like G1, G2, C1 based on section prefix + order. */
export function buildPrompts(
  sections: ScuntSection[],
  tasks: ScuntTask[],
): ScuntPrompt[] {
  const sortedSections = [...sections].sort((a, b) => a.sort_order - b.sort_order);
  const out: ScuntPrompt[] = [];
  for (const section of sortedSections) {
    const sectionTasks = tasks
      .filter((t) => t.section_key === section.key)
      .sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));
    sectionTasks.forEach((t, i) =>
      out.push({ ...t, code: `${section.prefix}${i + 1}`, section_label: section.label }),
    );
  }
  return out;
}

export function safeFilePart(s: string): string {
  return (
    s
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^A-Za-z0-9]+/g, "")
      .slice(0, 40) || "Unknown"
  );
}

export function extFromContentType(ct: string): string {
  switch (ct) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "video/mp4":
      return "mp4";
    case "video/quicktime":
      return "mov";
    default:
      return "bin";
  }
}

/** <PromptCode>_<SubmitterName>[_n].<ext> */
export function submissionFileName(
  code: string,
  submitter: string,
  contentType: string,
  index: number,
  total: number,
): string {
  const suffix = total > 1 ? `_${index + 1}` : "";
  return `${safeFilePart(code)}_${safeFilePart(submitter)}${suffix}.${extFromContentType(contentType)}`;
}
