import type {
  AnalyticsOverview,
  AuthenticatedUser,
  CompletionSetInput,
  CompletionToggleInput,
  DateRangeQuery,
  FocusActiveResult,
  FocusMutationResponse,
  HabitCreateInput,
  HabitCreateResult,
  HabitInitialData,
  HabitMutationResult,
  HabitUpdateInput,
  MilestoneInput,
  MilestoneListResult,
  MilestoneReorderInput,
  MilestoneResult,
  PlannerTaskCreateInput,
  PlannerTaskMoveInput,
  PlannerTaskResult,
  PlannerTasksResult,
  PlannerTaskUpdateInput,
  PomodoroSettings,
  SuccessResult,
  WorkGoalSettings,
  WorkGoalSettingsResult,
} from "./contracts";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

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

type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
type TokenSource = () =>
  string | null | undefined | Promise<string | null | undefined>;

export interface ApiClientOptions {
  baseUrl: string;
  getToken?: TokenSource;
  fetch?: typeof globalThis.fetch;
}

export interface ApiClient {
  auth: {
    me(): Promise<AuthenticatedUser>;
    localBootstrap(): Promise<void>;
  };
  habits: {
    getInitialData(): Promise<HabitInitialData>;
    create(input: HabitCreateInput): Promise<HabitCreateResult>;
    update(id: string, input: HabitUpdateInput): Promise<HabitMutationResult>;
    delete(id: string): Promise<SuccessResult>;
    reorder(ids: string[]): Promise<SuccessResult>;
    toggleCompletion(
      input: CompletionToggleInput,
    ): Promise<HabitMutationResult>;
    setCompletion(input: CompletionSetInput): Promise<HabitMutationResult>;
    saveNotes(id: string, notes: string | null): Promise<SuccessResult>;
  };
  planner: {
    getTasks(from: string, to: string): Promise<PlannerTasksResult>;
    createTask(input: PlannerTaskCreateInput): Promise<PlannerTaskResult>;
    updateTask(
      id: string,
      input: PlannerTaskUpdateInput,
    ): Promise<PlannerTaskResult>;
    deleteTask(id: string): Promise<SuccessResult>;
    reorderTasks(ids: string[]): Promise<SuccessResult>;
    moveTask(
      id: string,
      input: PlannerTaskMoveInput,
    ): Promise<PlannerTaskResult>;
  };
  milestones: {
    getForHabit(habitId: string): Promise<MilestoneListResult>;
    create(
      habitId: string,
      input: MilestoneInput,
    ): Promise<MilestoneResult>;
    reorder(
      habitId: string,
      input: MilestoneReorderInput,
    ): Promise<SuccessResult>;
    update(id: string, input: MilestoneInput): Promise<MilestoneResult>;
    delete(id: string): Promise<SuccessResult>;
  };
  settings: {
    getWorkGoals(): Promise<WorkGoalSettings>;
    saveWorkGoals(input: WorkGoalSettings): Promise<WorkGoalSettingsResult>;
  };
  focus: {
    getActive(): Promise<FocusActiveResult>;
    startSession(taskId: string): Promise<FocusMutationResponse>;
    startPomodoro(
      sessionId: string,
      settings: PomodoroSettings,
    ): Promise<FocusMutationResponse>;
    advancePomodoro(sessionId: string): Promise<FocusMutationResponse>;
    takePomodoroBreak(sessionId: string): Promise<FocusMutationResponse>;
    stopPomodoro(sessionId: string): Promise<FocusMutationResponse>;
    pause(sessionId: string): Promise<FocusMutationResponse>;
    resume(
      sessionId: string,
      skipBreak?: boolean,
    ): Promise<FocusMutationResponse>;
    finish(
      sessionId: string,
      markTaskDone?: boolean,
    ): Promise<FocusMutationResponse>;
    heartbeat(sessionId: string): Promise<FocusMutationResponse>;
  };
  analytics: {
    getOverview(from: string, to: string): Promise<AnalyticsOverview>;
  };
  getInitialData(): Promise<HabitInitialData>;
  getActiveFocusSession(): Promise<FocusActiveResult>;
  getPlannerTasks(from: string, to: string): Promise<PlannerTasksResult>;
  getHabitMilestones(habitId: string): Promise<MilestoneListResult>;
  getWorkGoalSettings(): Promise<WorkGoalSettings>;
  getAnalyticsOverview(from: string, to: string): Promise<AnalyticsOverview>;
  localBootstrap(): Promise<void>;
}

interface SuccessEnvelope<T> {
  success: true;
  data?: T;
}

function unwrapSuccessEnvelope<T>(payload: unknown): T {
  if (
    payload !== null &&
    typeof payload === "object" &&
    (payload as { success?: unknown }).success === true
  ) {
    return (payload as SuccessEnvelope<T>).data as T;
  }

  return payload as T;
}

async function readErrorMessage(response: Response): Promise<string> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return `Request failed with status ${response.status}`;
  }

  if (payload && typeof payload === "object") {
    const body = payload as Record<string, unknown>;
    if (typeof body.message === "string") return body.message;
    if (Array.isArray(body.message)) {
      const messages = body.message.filter(
        (message): message is string => typeof message === "string",
      );
      if (messages.length > 0) return messages.join(", ");
    }
    if (typeof body.error === "string") return body.error;
  }

  return `Request failed with status ${response.status}`;
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const baseUrl = options.baseUrl.replace(/\/$/, "");
  const fetchImpl = options.fetch ?? globalThis.fetch;

  async function request<T>(
    method: HttpMethod,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const token = await options.getToken?.();
    const headers: Record<string, string> = {
      accept: "application/json",
      "content-type": "application/json",
    };
    if (token) headers.authorization = `Bearer ${token}`;

    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

    if (!response.ok) {
      throw new ApiError(response.status, await readErrorMessage(response));
    }
    if (response.status === 204) return undefined as T;

    const text = await response.text();
    const payload: unknown = text ? JSON.parse(text) : undefined;
    return unwrapSuccessEnvelope<T>(payload);
  }

  const getInitialData = () =>
    request<HabitInitialData>("GET", apiPaths.habits.initialData);
  const getActiveFocusSession = () =>
    request<FocusActiveResult>("GET", apiPaths.focus.getActive);
  const getPlannerTasks = (from: string, to: string) =>
    request<PlannerTasksResult>("GET", apiPaths.planner.tasks({ from, to }));
  const getHabitMilestones = (habitId: string) =>
    request<MilestoneListResult>("GET", apiPaths.milestones.forHabit(habitId));
  const getWorkGoals = () =>
    request<WorkGoalSettings>("GET", apiPaths.settings.workGoals);
  const getAnalyticsOverview = (from: string, to: string) =>
    request<AnalyticsOverview>(
      "GET",
      apiPaths.analytics.overview({ from, to }),
    );
  const localBootstrap = () =>
    request<void>("POST", apiPaths.auth.localBootstrap);

  return {
    auth: {
      me: () => request<AuthenticatedUser>("GET", apiPaths.auth.me),
      localBootstrap,
    },
    habits: {
      getInitialData,
      create: (input) =>
        request<HabitCreateResult>("POST", apiPaths.habits.create, input),
      update: (id, input) =>
        request<HabitMutationResult>(
          "PATCH",
          apiPaths.habits.update(id),
          input,
        ),
      delete: (id) =>
        request<SuccessResult>("DELETE", apiPaths.habits.delete(id)),
      reorder: (ids) =>
        request<SuccessResult>("POST", apiPaths.habits.reorder, { ids }),
      toggleCompletion: (input) =>
        request<SuccessResult>("POST", apiPaths.habits.toggleCompletion, input),
      setCompletion: (input) =>
        request<SuccessResult>("POST", apiPaths.habits.setCompletion, input),
      saveNotes: (id, notes) =>
        request<SuccessResult>("PATCH", apiPaths.habits.saveNotes(id), {
          notes,
        }),
    },
    planner: {
      getTasks: getPlannerTasks,
      createTask: (input) =>
        request<PlannerTaskResult>("POST", apiPaths.planner.create, input),
      updateTask: (id, input) =>
        request<PlannerTaskResult>("PATCH", apiPaths.planner.update(id), input),
      deleteTask: (id) =>
        request<SuccessResult>("DELETE", apiPaths.planner.delete(id)),
      reorderTasks: (ids) =>
        request<SuccessResult>("POST", apiPaths.planner.reorder, { ids }),
      moveTask: (id, input) =>
        request<PlannerTaskResult>("POST", apiPaths.planner.move(id), input),
    },
    milestones: {
      getForHabit: getHabitMilestones,
      create: (habitId, input) =>
        request<MilestoneResult>(
          "POST",
          apiPaths.milestones.create(habitId),
          input,
        ),
      reorder: (habitId, input) =>
        request<SuccessResult>(
          "POST",
          apiPaths.milestones.reorder(habitId),
          input,
        ),
      update: (id, input) =>
        request<MilestoneResult>(
          "PATCH",
          apiPaths.milestones.update(id),
          input,
        ),
      delete: (id) =>
        request<SuccessResult>("DELETE", apiPaths.milestones.delete(id)),
    },
    settings: {
      getWorkGoals,
      saveWorkGoals: (input) =>
        request<WorkGoalSettingsResult>(
          "PUT",
          apiPaths.settings.workGoals,
          input,
        ),
    },
    focus: {
      getActive: getActiveFocusSession,
      startSession: (taskId) =>
        request<FocusMutationResponse>("POST", apiPaths.focus.startSession, {
          taskId,
        }),
      startPomodoro: (sessionId, settings) =>
        request<FocusMutationResponse>(
          "POST",
          apiPaths.focus.startPomodoro(sessionId),
          settings,
        ),
      advancePomodoro: (sessionId) =>
        request<FocusMutationResponse>(
          "POST",
          apiPaths.focus.advancePomodoro(sessionId),
        ),
      takePomodoroBreak: (sessionId) =>
        request<FocusMutationResponse>(
          "POST",
          apiPaths.focus.breakPomodoro(sessionId),
        ),
      stopPomodoro: (sessionId) =>
        request<FocusMutationResponse>(
          "POST",
          apiPaths.focus.stopPomodoro(sessionId),
        ),
      pause: (sessionId) =>
        request<FocusMutationResponse>("POST", apiPaths.focus.pause(sessionId)),
      resume: (sessionId, skipBreak = false) =>
        request<FocusMutationResponse>(
          "POST",
          apiPaths.focus.resume(sessionId),
          {
            skipBreak,
          },
        ),
      finish: (sessionId, markTaskDone = false) =>
        request<FocusMutationResponse>(
          "POST",
          apiPaths.focus.finish(sessionId),
          {
            markTaskDone,
          },
        ),
      heartbeat: (sessionId) =>
        request<FocusMutationResponse>(
          "POST",
          apiPaths.focus.heartbeat(sessionId),
        ),
    },
    analytics: {
      getOverview: getAnalyticsOverview,
    },
    getInitialData,
    getActiveFocusSession,
    getPlannerTasks,
    getHabitMilestones,
    getWorkGoalSettings: getWorkGoals,
    getAnalyticsOverview,
    localBootstrap,
  };
}
