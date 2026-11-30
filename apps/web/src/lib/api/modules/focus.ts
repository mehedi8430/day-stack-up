import type { ApiRequest } from "../request";
import type {
  FocusActiveResult,
  FocusMutationResponse,
  PomodoroSettings,
} from "../contracts";
import { apiPaths } from "../paths";

export function createFocusApi(request: ApiRequest) {
  return {
    getActive: () =>
      request<FocusActiveResult>("GET", apiPaths.focus.getActive),
    startSession: (taskId: string) =>
      request<FocusMutationResponse>("POST", apiPaths.focus.startSession, {
        taskId,
      }),
    startPomodoro: (sessionId: string, settings: PomodoroSettings) =>
      request<FocusMutationResponse>(
        "POST",
        apiPaths.focus.startPomodoro(sessionId),
        settings,
      ),
    advancePomodoro: (sessionId: string) =>
      request<FocusMutationResponse>(
        "POST",
        apiPaths.focus.advancePomodoro(sessionId),
      ),
    takePomodoroBreak: (sessionId: string) =>
      request<FocusMutationResponse>(
        "POST",
        apiPaths.focus.breakPomodoro(sessionId),
      ),
    stopPomodoro: (sessionId: string) =>
      request<FocusMutationResponse>(
        "POST",
        apiPaths.focus.stopPomodoro(sessionId),
      ),
    pause: (sessionId: string) =>
      request<FocusMutationResponse>("POST", apiPaths.focus.pause(sessionId)),
    resume: (sessionId: string, skipBreak = false) =>
      request<FocusMutationResponse>(
        "POST",
        apiPaths.focus.resume(sessionId),
        { skipBreak },
      ),
    finish: (sessionId: string, markTaskDone = false) =>
      request<FocusMutationResponse>(
        "POST",
        apiPaths.focus.finish(sessionId),
        { markTaskDone },
      ),
    heartbeat: (sessionId: string) =>
      request<FocusMutationResponse>(
        "POST",
        apiPaths.focus.heartbeat(sessionId),
      ),
  };
}
