import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { FocusSession as FocusSessionModel, Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  POMODORO_ERROR,
  type FocusActiveResult,
  type FocusMutationResult,
  type PlannerTaskPatch,
} from '../../common/api-contracts.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { StartPomodoroDto } from './dto/start-pomodoro.dto.js';
import {
  getSessionElapsedSeconds,
  lockFocusSession,
  mergeTaskUpdate,
  sessionInclude,
  syncTrackedTime,
  type FocusSessionRow,
} from './focus-accounting.js';
import { mapFocusSession } from './focus.mapper.js';
import {
  syncHabitCompletionsForTaskChange,
  taskHabitSelect,
} from '../planner/task-habit-sync.js';
import {
  getPomodoroBreakPhase,
  getPomodoroRemainingSeconds,
} from './focus-timer.js';

type TransactionResult = {
  session: FocusSessionRow;
  taskUpdates: PlannerTaskPatch[];
};

function toMutationResult(result: TransactionResult): FocusMutationResult {
  return {
    session: mapFocusSession(result.session),
    taskUpdates: result.taskUpdates,
  };
}

function isValidPomodoroSettings(settings: StartPomodoroDto): boolean {
  return (
    Number.isInteger(settings.focusMinutes) &&
    settings.focusMinutes >= 1 &&
    settings.focusMinutes <= 120 &&
    Number.isInteger(settings.shortBreakMinutes) &&
    settings.shortBreakMinutes >= 1 &&
    settings.shortBreakMinutes <= 30 &&
    Number.isInteger(settings.longBreakMinutes) &&
    settings.longBreakMinutes >= 1 &&
    settings.longBreakMinutes <= 60
  );
}

async function pauseSession(
  tx: Prisma.TransactionClient,
  session: FocusSessionModel,
  now: Date,
): Promise<{
  session: FocusSessionRow;
  taskUpdate?: PlannerTaskPatch;
}> {
  const elapsedSeconds = getSessionElapsedSeconds(session, now);
  const sync = await syncTrackedTime(tx, session, elapsedSeconds, now);
  const pomodoroRemainingSeconds = session.pomodoroEnabled
    ? getPomodoroRemainingSeconds(
      session.pomodoroPhaseEndsAt?.toISOString() ?? null,
      session.pomodoroRemainingSeconds,
      now.getTime(),
    )
    : session.pomodoroRemainingSeconds;

  const updated = await tx.focusSession.update({
    where: { id: session.id, userId: session.userId },
    data: {
      accumulatedSeconds: elapsedSeconds,
      segmentStartedAt: null,
      status: 'paused',
      pomodoroPhaseEndsAt: null,
      pomodoroRemainingSeconds,
      reportedSeconds: sync.reportedSeconds,
      updatedAt: now,
    },
    include: sessionInclude,
  });

  return { session: updated, taskUpdate: sync.taskUpdate };
}

async function completePomodoroFocus(
  tx: Prisma.TransactionClient,
  session: FocusSessionRow,
  now: Date,
  finishEarly = false,
): Promise<{
  session: FocusSessionRow;
  taskUpdate?: PlannerTaskPatch;
}> {
  const scheduledEnd = session.pomodoroPhaseEndsAt;
  if (
    !session.pomodoroEnabled ||
    session.pomodoroPhase !== 'focus' ||
    !scheduledEnd ||
    (!finishEarly && scheduledEnd.getTime() > now.getTime())
  ) {
    return { session };
  }

  const focusEndedAt = finishEarly ? now : scheduledEnd;
  const elapsedSeconds = getSessionElapsedSeconds(session, focusEndedAt);
  const sync = await syncTrackedTime(tx, session, elapsedSeconds, now);
  const completedCount = session.pomodoroCompletedCount + 1;
  const phase = getPomodoroBreakPhase(completedCount);
  const breakMinutes =
    phase === 'long_break'
      ? session.pomodoroLongBreakMinutes
      : session.pomodoroShortBreakMinutes;
  const breakEndsAt = new Date(focusEndedAt.getTime() + breakMinutes * 60_000);

  const updated = await tx.focusSession.update({
    where: { id: session.id, userId: session.userId },
    data: {
      status: 'paused',
      segmentStartedAt: null,
      accumulatedSeconds: elapsedSeconds,
      reportedSeconds: sync.reportedSeconds,
      pomodoroPhase: phase,
      pomodoroPhaseEndsAt: breakEndsAt,
      pomodoroRemainingSeconds: null,
      pomodoroCompletedCount: completedCount,
      updatedAt: now,
    },
    include: sessionInclude,
  });

  return { session: updated, taskUpdate: sync.taskUpdate };
}

async function pauseRunningSessions(
  tx: Prisma.TransactionClient,
  userId: string,
  exceptSessionId: string | null,
  now: Date,
): Promise<PlannerTaskPatch[]> {
  const running = await tx.focusSession.findMany({
    where: {
      userId,
      status: 'running',
      endedAt: null,
      ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
    },
  });

  const taskUpdates: PlannerTaskPatch[] = [];
  for (const candidate of running) {
    const session = await lockFocusSession(tx, candidate.id, userId);
    if (!session || session.status !== 'running') continue;

    if (
      session.pomodoroEnabled &&
      session.pomodoroPhase === 'focus' &&
      session.pomodoroPhaseEndsAt &&
      session.pomodoroPhaseEndsAt.getTime() <= now.getTime()
    ) {
      const completed = await completePomodoroFocus(tx, session, now);
      if (completed.taskUpdate) {
        mergeTaskUpdate(taskUpdates, completed.taskUpdate);
      }
    } else {
      const paused = await pauseSession(tx, session, now);
      if (paused.taskUpdate) {
        mergeTaskUpdate(taskUpdates, paused.taskUpdate);
      }
    }
  }
  return taskUpdates;
}

@Injectable()
export class FocusService {
  constructor(private readonly prisma: PrismaService) { }

  async getActiveSession(user: AuthenticatedUser): Promise<FocusActiveResult> {
    const running = await this.prisma.focusSession.findFirst({
      where: { userId: user.id, status: 'running', endedAt: null },
      include: sessionInclude,
      orderBy: { updatedAt: 'desc' },
    });
    if (running) return { session: mapFocusSession(running) };

    const paused = await this.prisma.focusSession.findFirst({
      where: { userId: user.id, status: 'paused', endedAt: null },
      include: sessionInclude,
      orderBy: { updatedAt: 'desc' },
    });

    return { session: paused ? mapFocusSession(paused) : null };
  }

  async startSession(
    user: AuthenticatedUser,
    taskId: string,
  ): Promise<FocusMutationResult> {
    const task = await this.prisma.dailyPlannerTask.findFirst({
      where: { id: taskId, userId: user.id },
      select: { id: true },
    });
    if (!task) throw new NotFoundException('Task not found');

    const now = new Date();
    const result = await this.prisma.$transaction(
      async (tx): Promise<TransactionResult> => {
        const taskUpdates: PlannerTaskPatch[] = [];
        const existingSummary = await tx.focusSession.findFirst({
          where: { userId: user.id, taskId, endedAt: null },
        });
        const existing = existingSummary
          ? await lockFocusSession(tx, existingSummary.id, user.id)
          : null;

        const pausedUpdates = await pauseRunningSessions(
          tx,
          user.id,
          existing?.id ?? null,
          now,
        );
        for (const update of pausedUpdates) {
          mergeTaskUpdate(taskUpdates, update);
        }

        let session: FocusSessionRow;
        if (existing) {
          if (existing.status === 'running') {
            session = await tx.focusSession.findFirstOrThrow({
              where: { id: existing.id, userId: user.id },
              include: sessionInclude,
            });
          } else {
            const resumePomodoro =
              existing.pomodoroEnabled && existing.pomodoroPhase !== null;
            const remainingSeconds =
              existing.pomodoroPhase === 'focus'
                ? (existing.pomodoroRemainingSeconds ??
                  existing.pomodoroFocusMinutes * 60)
                : existing.pomodoroFocusMinutes * 60;
            session = await tx.focusSession.update({
              where: { id: existing.id, userId: user.id },
              data: {
                status: 'running',
                segmentStartedAt: now,
                ...(resumePomodoro
                  ? {
                    pomodoroPhase: 'focus' as const,
                    pomodoroPhaseEndsAt: new Date(
                      now.getTime() + remainingSeconds * 1000,
                    ),
                    pomodoroRemainingSeconds: null,
                  }
                  : {}),
                updatedAt: now,
              },
              include: sessionInclude,
            });
          }
        } else {
          session = await tx.focusSession.create({
            data: {
              userId: user.id,
              taskId,
              status: 'running',
              startedAt: now,
              segmentStartedAt: now,
              accumulatedSeconds: 0,
              reportedSeconds: 0,
            },
            include: sessionInclude,
          });
        }

        return { session, taskUpdates };
      },
    );

    return toMutationResult(result);
  }

  async startPomodoro(
    user: AuthenticatedUser,
    sessionId: string,
    settings: StartPomodoroDto,
  ): Promise<FocusMutationResult> {
    if (!isValidPomodoroSettings(settings)) {
      throw new BadRequestException(POMODORO_ERROR);
    }

    const now = new Date();
    const result = await this.prisma.$transaction(
      async (tx): Promise<TransactionResult> => {
        const session = await lockFocusSession(tx, sessionId, user.id);
        if (!session || session.status === 'completed' || session.endedAt) {
          throw new BadRequestException(
            'An active focus session is required',
          );
        }

        if (session.pomodoroEnabled) {
          return { session, taskUpdates: [] };
        }

        const taskUpdates = await pauseRunningSessions(
          tx,
          user.id,
          session.id,
          now,
        );
        const focusEndsAt = new Date(
          now.getTime() + settings.focusMinutes * 60_000,
        );
        const updated = await tx.focusSession.update({
          where: { id: session.id, userId: user.id },
          data: {
            status: 'running',
            segmentStartedAt:
              session.status === 'running'
                ? (session.segmentStartedAt ?? now)
                : now,
            pomodoroEnabled: true,
            pomodoroPhase: 'focus',
            pomodoroPhaseEndsAt: focusEndsAt,
            pomodoroRemainingSeconds: null,
            pomodoroFocusMinutes: settings.focusMinutes,
            pomodoroShortBreakMinutes: settings.shortBreakMinutes,
            pomodoroLongBreakMinutes: settings.longBreakMinutes,
            pomodoroCompletedCount: 0,
            updatedAt: now,
          },
          include: sessionInclude,
        });

        return { session: updated, taskUpdates };
      },
    );

    return toMutationResult(result);
  }

  async advancePomodoro(
    user: AuthenticatedUser,
    sessionId: string,
  ): Promise<FocusMutationResult> {
    const now = new Date();
    const result = await this.prisma.$transaction(
      async (tx): Promise<TransactionResult> => {
        const session = await lockFocusSession(tx, sessionId, user.id);
        if (!session) throw new NotFoundException('Focus session not found');

        const completed = await completePomodoroFocus(tx, session, now);
        return {
          session: completed.session,
          taskUpdates: completed.taskUpdate ? [completed.taskUpdate] : [],
        };
      },
    );

    return toMutationResult(result);
  }

  async takePomodoroBreak(
    user: AuthenticatedUser,
    sessionId: string,
  ): Promise<FocusMutationResult> {
    const now = new Date();
    const result = await this.prisma.$transaction(
      async (tx): Promise<TransactionResult> => {
        const session = await lockFocusSession(tx, sessionId, user.id);
        if (!session) throw new NotFoundException('Focus session not found');
        if (
          !session.pomodoroEnabled ||
          session.pomodoroPhase !== 'focus' ||
          !session.pomodoroPhaseEndsAt
        ) {
          throw new BadRequestException(
            'An active Pomodoro focus phase is required',
          );
        }

        const completed = await completePomodoroFocus(tx, session, now, true);
        return {
          session: completed.session,
          taskUpdates: completed.taskUpdate ? [completed.taskUpdate] : [],
        };
      },
    );

    return toMutationResult(result);
  }

  async stopPomodoro(
    user: AuthenticatedUser,
    sessionId: string,
  ): Promise<FocusMutationResult> {
    const now = new Date();
    const result = await this.prisma.$transaction(
      async (tx): Promise<TransactionResult> => {
        let session = await lockFocusSession(tx, sessionId, user.id);
        if (!session) throw new NotFoundException('Focus session not found');
        if (session.status === 'completed' || !session.pomodoroEnabled) {
          return { session, taskUpdates: [] };
        }

        const taskUpdates: PlannerTaskPatch[] = [];
        if (
          session.pomodoroPhase === 'focus' &&
          session.pomodoroPhaseEndsAt &&
          session.pomodoroPhaseEndsAt.getTime() <= now.getTime()
        ) {
          const completed = await completePomodoroFocus(tx, session, now);
          session = completed.session;
          if (completed.taskUpdate) {
            mergeTaskUpdate(taskUpdates, completed.taskUpdate);
          }
        }

        const leavingBreak =
          session.pomodoroPhase === 'short_break' ||
          session.pomodoroPhase === 'long_break';
        if (leavingBreak) {
          const pausedUpdates = await pauseRunningSessions(
            tx,
            user.id,
            session.id,
            now,
          );
          for (const update of pausedUpdates) {
            mergeTaskUpdate(taskUpdates, update);
          }
        }

        const shouldRun = session.status === 'running' || leavingBreak;
        const updated = await tx.focusSession.update({
          where: { id: session.id, userId: user.id },
          data: {
            status: shouldRun ? 'running' : 'paused',
            segmentStartedAt: shouldRun
              ? leavingBreak
                ? now
                : (session.segmentStartedAt ?? now)
              : null,
            pomodoroEnabled: false,
            pomodoroPhase: null,
            pomodoroPhaseEndsAt: null,
            pomodoroRemainingSeconds: null,
            updatedAt: now,
          },
          include: sessionInclude,
        });

        return { session: updated, taskUpdates };
      },
    );

    return toMutationResult(result);
  }

  async pauseFocus(
    user: AuthenticatedUser,
    sessionId: string,
  ): Promise<FocusMutationResult> {
    const now = new Date();
    const result = await this.prisma.$transaction(
      async (tx): Promise<TransactionResult> => {
        const session = await lockFocusSession(tx, sessionId, user.id);
        if (!session) throw new NotFoundException('Focus session not found');

        if (
          session.pomodoroEnabled &&
          session.pomodoroPhase === 'focus' &&
          session.pomodoroPhaseEndsAt &&
          session.pomodoroPhaseEndsAt.getTime() <= now.getTime()
        ) {
          const completed = await completePomodoroFocus(tx, session, now);
          return {
            session: completed.session,
            taskUpdates: completed.taskUpdate ? [completed.taskUpdate] : [],
          };
        }

        if (
          session.pomodoroEnabled &&
          session.status === 'paused' &&
          (session.pomodoroPhase === 'short_break' ||
            session.pomodoroPhase === 'long_break') &&
          session.pomodoroPhaseEndsAt
        ) {
          const remainingSeconds = getPomodoroRemainingSeconds(
            session.pomodoroPhaseEndsAt.toISOString(),
            null,
            now.getTime(),
          );
          const paused = await tx.focusSession.update({
            where: { id: session.id, userId: user.id },
            data: {
              pomodoroPhaseEndsAt: null,
              pomodoroRemainingSeconds: remainingSeconds,
              updatedAt: now,
            },
            include: sessionInclude,
          });
          return { session: paused, taskUpdates: [] };
        }

        if (session.status !== 'running') {
          return { session, taskUpdates: [] };
        }

        const paused = await pauseSession(tx, session, now);
        return {
          session: paused.session,
          taskUpdates: paused.taskUpdate ? [paused.taskUpdate] : [],
        };
      },
    );

    return toMutationResult(result);
  }

  async resumeFocus(
    user: AuthenticatedUser,
    sessionId: string,
    skipBreak: boolean,
  ): Promise<FocusMutationResult> {
    const now = new Date();
    const result = await this.prisma.$transaction(
      async (tx): Promise<TransactionResult> => {
        const session = await lockFocusSession(tx, sessionId, user.id);
        if (!session) throw new NotFoundException('Focus session not found');
        if (session.status === 'completed' || session.status === 'running') {
          return { session, taskUpdates: [] };
        }

        if (session.pomodoroEnabled) {
          const isBreak =
            session.pomodoroPhase === 'short_break' ||
            session.pomodoroPhase === 'long_break';
          if (isBreak) {
            const remainingSeconds = getPomodoroRemainingSeconds(
              session.pomodoroPhaseEndsAt?.toISOString() ?? null,
              session.pomodoroRemainingSeconds,
              now.getTime(),
            );
            if (
              !skipBreak &&
              remainingSeconds !== null &&
              remainingSeconds > 0
            ) {
              const resumedBreak = await tx.focusSession.update({
                where: { id: session.id, userId: user.id },
                data: {
                  pomodoroPhaseEndsAt: new Date(
                    now.getTime() + remainingSeconds * 1000,
                  ),
                  pomodoroRemainingSeconds: null,
                  updatedAt: now,
                },
                include: sessionInclude,
              });
              return { session: resumedBreak, taskUpdates: [] };
            }

            const taskUpdates = await pauseRunningSessions(
              tx,
              user.id,
              session.id,
              now,
            );
            const focusEndsAt = new Date(
              now.getTime() + session.pomodoroFocusMinutes * 60_000,
            );
            const resumedFocus = await tx.focusSession.update({
              where: { id: session.id, userId: user.id },
              data: {
                status: 'running',
                segmentStartedAt: now,
                pomodoroPhase: 'focus',
                pomodoroPhaseEndsAt: focusEndsAt,
                pomodoroRemainingSeconds: null,
                updatedAt: now,
              },
              include: sessionInclude,
            });
            return { session: resumedFocus, taskUpdates };
          }

          if (session.pomodoroPhase === 'focus') {
            const remainingSeconds =
              session.pomodoroRemainingSeconds ??
              session.pomodoroFocusMinutes * 60;
            const taskUpdates = await pauseRunningSessions(
              tx,
              user.id,
              session.id,
              now,
            );
            const resumedFocus = await tx.focusSession.update({
              where: { id: session.id, userId: user.id },
              data: {
                status: 'running',
                segmentStartedAt: now,
                pomodoroPhaseEndsAt: new Date(
                  now.getTime() + remainingSeconds * 1000,
                ),
                pomodoroRemainingSeconds: null,
                updatedAt: now,
              },
              include: sessionInclude,
            });
            return { session: resumedFocus, taskUpdates };
          }
        }

        const taskUpdates = await pauseRunningSessions(
          tx,
          user.id,
          session.id,
          now,
        );
        const running = await tx.focusSession.update({
          where: { id: session.id, userId: user.id },
          data: {
            status: 'running',
            segmentStartedAt: now,
            updatedAt: now,
          },
          include: sessionInclude,
        });

        return { session: running, taskUpdates };
      },
    );

    return toMutationResult(result);
  }

  async finishSession(
    user: AuthenticatedUser,
    sessionId: string,
    markTaskDone: boolean,
  ): Promise<FocusMutationResult> {
    const now = new Date();
    const result = await this.prisma.$transaction(
      async (tx): Promise<TransactionResult> => {
        let session = await lockFocusSession(tx, sessionId, user.id);
        if (!session) throw new NotFoundException('Focus session not found');

        if (session.status === 'completed') {
          if (!markTaskDone) {
            return { session, taskUpdates: [] };
          }

          const before = await tx.dailyPlannerTask.findFirst({
            where: { id: session.taskId, userId: user.id },
            select: taskHabitSelect,
          });
          const updatedTask = await tx.dailyPlannerTask.update({
            where: { id: session.taskId, userId: user.id },
            data: { status: 'done', updatedAt: now },
            select: taskHabitSelect,
          });
          await syncHabitCompletionsForTaskChange(
            tx,
            user.id,
            before,
            updatedTask,
          );
          return {
            session,
            taskUpdates: [{ id: session.taskId, status: 'done' }],
          };
        }

        const taskUpdates: PlannerTaskPatch[] = [];
        if (
          session.pomodoroEnabled &&
          session.pomodoroPhase === 'focus' &&
          session.pomodoroPhaseEndsAt &&
          session.pomodoroPhaseEndsAt.getTime() <= now.getTime()
        ) {
          const completed = await completePomodoroFocus(tx, session, now);
          session = completed.session;
          if (completed.taskUpdate) {
            mergeTaskUpdate(taskUpdates, completed.taskUpdate);
          }
        }

        const elapsedSeconds = getSessionElapsedSeconds(session, now);
        const sync = await syncTrackedTime(tx, session, elapsedSeconds, now);
        if (sync.taskUpdate) {
          mergeTaskUpdate(taskUpdates, sync.taskUpdate);
        }

        const finished = await tx.focusSession.update({
          where: { id: session.id, userId: user.id },
          data: {
            accumulatedSeconds: elapsedSeconds,
            segmentStartedAt: null,
            endedAt: now,
            status: 'completed',
            reportedSeconds: sync.reportedSeconds,
            pomodoroPhaseEndsAt: null,
            pomodoroRemainingSeconds: null,
            updatedAt: now,
          },
          include: sessionInclude,
        });

        if (markTaskDone) {
          const before = await tx.dailyPlannerTask.findFirst({
            where: { id: session.taskId, userId: user.id },
            select: taskHabitSelect,
          });
          const updatedTask = await tx.dailyPlannerTask.update({
            where: { id: session.taskId, userId: user.id },
            data: { status: 'done', updatedAt: now },
            select: taskHabitSelect,
          });
          await syncHabitCompletionsForTaskChange(
            tx,
            user.id,
            before,
            updatedTask,
          );
          mergeTaskUpdate(taskUpdates, {
            id: session.taskId,
            status: 'done' as const,
          });
        }

        return { session: finished, taskUpdates };
      },
    );

    return toMutationResult(result);
  }

  async heartbeat(
    user: AuthenticatedUser,
    sessionId: string,
  ): Promise<FocusMutationResult> {
    const now = new Date();
    const result = await this.prisma.$transaction(
      async (tx): Promise<TransactionResult> => {
        const session = await lockFocusSession(tx, sessionId, user.id);
        if (!session) throw new NotFoundException('Focus session not found');
        if (
          session.pomodoroEnabled &&
          session.pomodoroPhase === 'focus' &&
          session.pomodoroPhaseEndsAt &&
          session.pomodoroPhaseEndsAt.getTime() <= now.getTime()
        ) {
          const completed = await completePomodoroFocus(tx, session, now);
          return {
            session: completed.session,
            taskUpdates: completed.taskUpdate ? [completed.taskUpdate] : [],
          };
        }
        if (session.status !== 'running') {
          return { session, taskUpdates: [] };
        }

        const elapsedSeconds = getSessionElapsedSeconds(session, now);
        const sync = await syncTrackedTime(tx, session, elapsedSeconds, now);

        const updated = await tx.focusSession.update({
          where: { id: session.id, userId: user.id },
          data: {
            accumulatedSeconds: elapsedSeconds,
            segmentStartedAt: now,
            reportedSeconds: sync.reportedSeconds,
            updatedAt: now,
          },
          include: sessionInclude,
        });

        return {
          session: updated,
          taskUpdates: sync.taskUpdate ? [sync.taskUpdate] : [],
        };
      },
    );

    return toMutationResult(result);
  }
}
