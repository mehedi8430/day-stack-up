import type {
  ContentVersion,
  ContentVersionStatus,
} from "@/lib/api/contracts";

export const STAGES: Array<{ value: ContentVersionStatus; label: string }> = [
  { value: "selected", label: "Selected" },
  { value: "draft", label: "Draft" },
  { value: "review", label: "Review" },
  { value: "scheduled", label: "Scheduled" },
  { value: "published", label: "Published" },
  { value: "reviewed", label: "Reviewed" },
];

export const STANDARD_METRICS = [
  "views",
  "impressions",
  "reactions",
  "comments",
  "shares",
  "clicks",
] as const;

export interface MetricDraft {
  id: number;
  name: string;
  value: string;
}

export function getTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
}

export function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}

export function metricDrafts(version: ContentVersion): MetricDraft[] {
  const standard: MetricDraft[] = STANDARD_METRICS.map((name, id) => ({
    id,
    name,
    value:
      version.metrics.find((metric) => metric.name.toLowerCase() === name)
        ?.value.toString() ?? "",
  }));
  const custom: MetricDraft[] = version.metrics
    .filter(
      (metric) =>
        !STANDARD_METRICS.some(
          (name) => metric.name.toLowerCase() === name,
        ),
    )
    .map((metric, index) => ({
      id: STANDARD_METRICS.length + index,
      name: metric.name,
      value: metric.value.toString(),
    }));
  return [...standard, ...custom];
}

export function hydrateVersion(
  version: ContentVersion,
  setters: {
    setDraftText: (value: string) => void;
    setFormat: (value: string) => void;
    setPlannedDate: (value: string) => void;
    setPlannedTime: (value: string) => void;
    setActualDate: (value: string) => void;
    setActualTime: (value: string) => void;
    setPostUrl: (value: string) => void;
    setReviewDueDate: (value: string) => void;
    setLearningNote: (value: string) => void;
    setMetrics: (value: MetricDraft[]) => void;
  },
) {
  setters.setDraftText(version.draftText ?? "");
  setters.setFormat(version.format ?? "");
  setters.setPlannedDate(version.plannedDate ?? "");
  setters.setPlannedTime(version.plannedTime ?? "");
  setters.setActualDate(version.actualDate ?? "");
  setters.setActualTime(version.actualTime ?? "");
  setters.setPostUrl(version.postUrl ?? "");
  setters.setReviewDueDate(version.reviewDueDate ?? "");
  setters.setLearningNote(version.learningNote ?? "");
  setters.setMetrics(metricDrafts(version));
}
