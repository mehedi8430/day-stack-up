import type { DateRangeQuery } from "./contracts";

function withQuery(path: string, query: DateRangeQuery): string {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  return `${path}?${params.toString()}`;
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
};
