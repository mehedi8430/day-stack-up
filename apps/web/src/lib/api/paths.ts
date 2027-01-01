import type { ContentIdeasQuery, DateRangeQuery } from "./contracts";

function withQuery(path: string, query: DateRangeQuery): string {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  return `${path}?${params.toString()}`;
}

function withContentQuery(query: ContentIdeasQuery = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.toString();
  return suffix ? `/content/ideas?${suffix}` : "/content/ideas";
}

function withContentResourceQuery(
  path: string,
  query: { cursor?: string; pageSize?: number; includeArchived?: boolean } = {},
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.toString();
  return suffix ? `${path}?${suffix}` : path;
}

function withSimpleQuery<T extends object>(path: string, query: T): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.toString();
  return suffix ? `${path}?${suffix}` : path;
}

export const apiPaths = {
  auth: {
    me: "/auth/me",
    localBootstrap: "/auth/local-bootstrap",
  },
  habits: {
    initialData: "/habits/initial-data",
    create: "/habits",
    update: (id: string) => `/habits/${encodeURIComponent(id)}`,
    delete: (id: string) => `/habits/${encodeURIComponent(id)}`,
    reorder: "/habits/reorder",
    toggleCompletion: "/habits/completions/toggle",
    setCompletion: "/habits/completions/set",
    saveNotes: (id: string) => `/habits/${encodeURIComponent(id)}/notes`,
    archive: (id: string) => `/habits/${encodeURIComponent(id)}/archive`,
    restore: (id: string) => `/habits/${encodeURIComponent(id)}/restore`,
  },
  planner: {
    tasks: (query: DateRangeQuery) => withQuery("/planner/tasks", query),
    create: "/planner/tasks",
    update: (id: string) => `/planner/tasks/${encodeURIComponent(id)}`,
    delete: (id: string) => `/planner/tasks/${encodeURIComponent(id)}`,
    reorder: "/planner/tasks/reorder",
    move: (id: string) => `/planner/tasks/${encodeURIComponent(id)}/move`,
  },
  milestones: {
    forHabit: (habitId: string) =>
      `/milestones/habits/${encodeURIComponent(habitId)}`,
    create: (habitId: string) =>
      `/milestones/habits/${encodeURIComponent(habitId)}`,
    reorder: (habitId: string) =>
      `/milestones/habits/${encodeURIComponent(habitId)}/reorder`,
    update: (id: string) => `/milestones/${encodeURIComponent(id)}`,
    delete: (id: string) => `/milestones/${encodeURIComponent(id)}`,
  },
  settings: {
    workGoals: "/settings/work-goals",
    profile: "/settings/profile",
    avatar: "/settings/avatar",
  },
  focus: {
    getActive: "/focus/active",
    startSession: "/focus/sessions",
    startPomodoro: (id: string) =>
      `/focus/sessions/${encodeURIComponent(id)}/pomodoro/start`,
    advancePomodoro: (id: string) =>
      `/focus/sessions/${encodeURIComponent(id)}/pomodoro/advance`,
    breakPomodoro: (id: string) =>
      `/focus/sessions/${encodeURIComponent(id)}/pomodoro/break`,
    stopPomodoro: (id: string) =>
      `/focus/sessions/${encodeURIComponent(id)}/pomodoro/stop`,
    pause: (id: string) => `/focus/sessions/${encodeURIComponent(id)}/pause`,
    resume: (id: string) => `/focus/sessions/${encodeURIComponent(id)}/resume`,
    finish: (id: string) => `/focus/sessions/${encodeURIComponent(id)}/finish`,
    heartbeat: (id: string) =>
      `/focus/sessions/${encodeURIComponent(id)}/heartbeat`,
  },
  analytics: {
    overview: (query: DateRangeQuery) =>
      withQuery("/analytics/overview", query),
  },
  content: {
    setup: "/content/setup",
    overview: (query: { timeZone?: string } = {}) =>
      withSimpleQuery("/content/overview", query),
    ideas: withContentQuery,
    idea: (id: string) => `/content/ideas/${encodeURIComponent(id)}`,
    ideaArchive: (id: string) =>
      `/content/ideas/${encodeURIComponent(id)}/archive`,
    ideaRestore: (id: string) =>
      `/content/ideas/${encodeURIComponent(id)}/restore`,
    ideaVersions: (id: string) =>
      `/content/ideas/${encodeURIComponent(id)}/versions`,
    published: "/content/published",
    channels: (query?: {
      cursor?: string;
      pageSize?: number;
      includeArchived?: boolean;
    }) =>
      withContentResourceQuery("/content/channels", query),
    channelArchive: (id: string) =>
      `/content/channels/${encodeURIComponent(id)}/archive`,
    channelRestore: (id: string) =>
      `/content/channels/${encodeURIComponent(id)}/restore`,
    pillars: (query?: {
      cursor?: string;
      pageSize?: number;
      includeArchived?: boolean;
    }) =>
      withContentResourceQuery("/content/pillars", query),
    pillarArchive: (id: string) =>
      `/content/pillars/${encodeURIComponent(id)}/archive`,
    pillarRestore: (id: string) =>
      `/content/pillars/${encodeURIComponent(id)}/restore`,
    checklist: (query?: {
      cursor?: string;
      pageSize?: number;
      includeArchived?: boolean;
    }) => withContentResourceQuery("/content/checklist", query),
    checklistArchive: (id: string) =>
      `/content/checklist/${encodeURIComponent(id)}/archive`,
    checklistRestore: (id: string) =>
      `/content/checklist/${encodeURIComponent(id)}/restore`,
    versions: (query: import("./contracts").ContentVersionsQuery = {}) =>
      withSimpleQuery("/content/versions", query),
    version: (id: string) =>
      `/content/versions/${encodeURIComponent(id)}`,
    versionTransition: (id: string) =>
      `/content/versions/${encodeURIComponent(id)}/transition`,
    versionResults: (id: string) =>
      `/content/versions/${encodeURIComponent(id)}/results`,
    versionChecklist: (id: string, itemId: string) =>
      `/content/versions/${encodeURIComponent(id)}/checklist/${encodeURIComponent(itemId)}`,
    versionArchive: (id: string) =>
      `/content/versions/${encodeURIComponent(id)}/archive`,
    versionRestore: (id: string) =>
      `/content/versions/${encodeURIComponent(id)}/restore`,
    calendar: (query: Record<string, string | undefined>) =>
      withSimpleQuery("/content/calendar", query),
    goal: (query: { timeZone?: string } = {}) =>
      withSimpleQuery("/content/goal", query),
    saveGoal: "/content/goal",
  },
};
