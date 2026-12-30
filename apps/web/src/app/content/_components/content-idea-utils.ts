import type {
  ContentIdeasQuery,
  ContentVersionStatus,
} from "@/lib/api/contracts";

export interface EvidenceDraft {
  id: number;
  url: string;
  label: string;
}

export const INITIAL_IDEA_FILTERS: ContentIdeasQuery = { pageSize: 25 };

export const CONTENT_STATUS_OPTIONS = [
  { value: "selected", label: "Selected" },
  { value: "draft", label: "Draft" },
  { value: "review", label: "Review" },
  { value: "scheduled", label: "Scheduled" },
  { value: "published", label: "Published" },
  { value: "analyzed", label: "Analyzed" },
] as const satisfies ReadonlyArray<{
  value: ContentVersionStatus;
  label: string;
}>;

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

export function formatContentDateLabel(date: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(
    new Date(`${date}T12:00:00`),
  );
}

export function getBrowserTimeZone(): string | undefined {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
}

export function countActiveFilters(filters: ContentIdeasQuery): number {
  return [
    filters.q,
    filters.channelId,
    filters.pillarId,
    filters.status,
    filters.from,
    filters.to,
    filters.includeArchived ? "archived" : "",
  ].filter(Boolean).length;
}
