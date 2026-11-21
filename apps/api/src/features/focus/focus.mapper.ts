import type {
  FocusSession,
  FocusSessionStatus,
  PlannerStatus,
  PomodoroPhase,
} from '../../common/api-contracts.js';
import type { FocusSessionRow } from './focus-accounting.js';

function toDateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function mapFocusSession(session: FocusSessionRow): FocusSession {
  return {
    id: session.id,
    userId: session.userId,
    taskId: session.taskId,
    taskTitle: session.task.title,
    taskDate: toDateKey(session.task.date),
    taskStatus: session.task.status as PlannerStatus,
    status: session.status as FocusSessionStatus,
    startedAt: session.startedAt.toISOString(),
    segmentStartedAt: session.segmentStartedAt?.toISOString() ?? null,
    endedAt: session.endedAt?.toISOString() ?? null,
    accumulatedSeconds: session.accumulatedSeconds,
    reportedSeconds: session.reportedSeconds,
    pomodoroEnabled: session.pomodoroEnabled,
    pomodoroPhase: session.pomodoroPhase as PomodoroPhase | null,
    pomodoroPhaseEndsAt: session.pomodoroPhaseEndsAt?.toISOString() ?? null,
    pomodoroRemainingSeconds: session.pomodoroRemainingSeconds,
    pomodoroFocusMinutes: session.pomodoroFocusMinutes,
    pomodoroShortBreakMinutes: session.pomodoroShortBreakMinutes,
    pomodoroLongBreakMinutes: session.pomodoroLongBreakMinutes,
    pomodoroCompletedCount: session.pomodoroCompletedCount,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
  };
}
