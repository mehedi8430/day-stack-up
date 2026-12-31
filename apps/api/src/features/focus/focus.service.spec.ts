import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { POMODORO_ERROR } from '../../common/api-contracts.js';
import type { PrismaService } from '../../database/prisma.service.js';
import { taskHabitSelect } from '../planner/task-habit-sync.js';
import { FocusService } from './focus.service.js';

const user: AuthenticatedUser = { id: 'user-1', email: 'user@example.com' };

function sessionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'session-1',
    userId: user.id,
    taskId: 'task-1',
    status: 'running',
    startedAt: new Date('2026-11-21T10:00:00.000Z'),
    segmentStartedAt: new Date('2026-11-21T10:00:00.000Z'),
    endedAt: null,
    accumulatedSeconds: 0,
    reportedSeconds: 0,
    pomodoroEnabled: false,
    pomodoroPhase: null,
    pomodoroPhaseEndsAt: null,
    pomodoroRemainingSeconds: null,
    pomodoroFocusMinutes: 25,
    pomodoroShortBreakMinutes: 5,
    pomodoroLongBreakMinutes: 15,
    pomodoroCompletedCount: 0,
    createdAt: new Date('2026-11-21T10:00:00.000Z'),
    updatedAt: new Date('2026-11-21T10:00:00.000Z'),
    task: {
      title: 'Write tests',
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'planned',
    },
    ...overrides,
  };
}

function createPrisma() {
  const tx = {
    $queryRaw: vi.fn(),
    focusSession: {
      findFirst: vi.fn(),
      findFirstOrThrow: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    dailyPlannerTask: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    completion: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
  const prisma = {
    focusSession: {
      findFirst: vi.fn(),
    },
    dailyPlannerTask: {
      findFirst: vi.fn(),
    },
    $transaction: vi.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };

  return {
    prisma: prisma as unknown as PrismaService,
    mocks: { prisma, tx },
  };
}

function rawSql(strings: unknown): string {
  return Array.isArray(strings) ? strings.join('') : String(strings);
}

describe('FocusService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads the active session only for the authenticated user', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.prisma.focusSession.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(sessionRow({ status: 'paused' }));
    const service = new FocusService(prisma);

    const result = await service.getActiveSession(user);

    expect(mocks.prisma.focusSession.findFirst).toHaveBeenNthCalledWith(1, {
      where: { userId: user.id, status: 'running', endedAt: null },
      include: expect.any(Object),
      orderBy: { updatedAt: 'desc' },
    });
    expect(mocks.prisma.focusSession.findFirst).toHaveBeenNthCalledWith(2, {
      where: { userId: user.id, status: 'paused', endedAt: null },
      include: expect.any(Object),
      orderBy: { updatedAt: 'desc' },
    });
    expect(result.session).toMatchObject({
      id: 'session-1',
      userId: user.id,
      taskTitle: 'Write tests',
      taskDate: '2026-11-21',
    });
  });

  it('starts a session only for an owned task', async () => {
    const { prisma, mocks } = createPrisma();
    const service = new FocusService(prisma);

    await expect(service.startSession(user, 'task-1')).rejects.toThrow(
      new NotFoundException('Task not found'),
    );
    expect(mocks.prisma.dailyPlannerTask.findFirst).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      select: { id: true },
    });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('creates a new session with the authenticated user id', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.prisma.dailyPlannerTask.findFirst.mockResolvedValue({ id: 'task-1' });
    mocks.tx.focusSession.findFirst.mockResolvedValue(null);
    mocks.tx.focusSession.findMany.mockResolvedValue([]);
    mocks.tx.focusSession.create.mockResolvedValue(sessionRow());
    const service = new FocusService(prisma);

    const result = await service.startSession(user, 'task-1');

    expect(mocks.tx.focusSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: user.id,
        taskId: 'task-1',
        status: 'running',
      }),
      include: expect.any(Object),
    });
    expect(result).toMatchObject({
      session: { id: 'session-1', taskId: 'task-1' },
      taskUpdates: [],
    });
  });

  it('rejects invalid Pomodoro durations before any database work', async () => {
    const { prisma, mocks } = createPrisma();
    const service = new FocusService(prisma);

    await expect(
      service.startPomodoro(user, 'session-1', {
        focusMinutes: 0,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
      }),
    ).rejects.toThrow(new BadRequestException(POMODORO_ERROR));
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('finishes a session with user-scoped updates and merged task patches', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:01:30.000Z'));
    const { prisma, mocks } = createPrisma();
    mocks.tx.$queryRaw.mockImplementation((strings: unknown) => {
      const sql = rawSql(strings);
      if (sql.includes('FOR UPDATE')) {
        return Promise.resolve([{ id: 'session-1' }]);
      }
      if (sql.includes('UPDATE "daily_planner_tasks"')) {
        return Promise.resolve([{ duration_minutes: 1 }]);
      }
      return Promise.resolve([]);
    });
    mocks.tx.focusSession.findFirst.mockResolvedValue(sessionRow());
    mocks.tx.focusSession.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.focusSession.update.mockResolvedValue(
      sessionRow({
        status: 'completed',
        segmentStartedAt: null,
        endedAt: new Date('2026-11-21T10:01:30.000Z'),
        accumulatedSeconds: 90,
        reportedSeconds: 60,
      }),
    );
    mocks.tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: null,
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'planned',
    });
    mocks.tx.dailyPlannerTask.update.mockResolvedValue({
      id: 'task-1',
      habitId: null,
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'done',
    });
    const service = new FocusService(prisma);

    const result = await service.finishSession(user, 'session-1', true);

    for (const call of mocks.tx.focusSession.update.mock.calls) {
      expect(call[0].where).toEqual({ id: 'session-1', userId: user.id });
    }
    expect(mocks.tx.dailyPlannerTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      data: { status: 'done', updatedAt: new Date('2026-11-21T10:01:30.000Z') },
      select: taskHabitSelect,
    });
    const incrementCall = mocks.tx.$queryRaw.mock.calls.find((call: unknown[]) =>
      rawSql(call[0]).includes('UPDATE "daily_planner_tasks"'),
    );
    expect(rawSql(incrementCall[0])).toContain('"user_id" =');
    expect(result.taskUpdates).toEqual([
      { id: 'task-1', durationMinutes: 1, status: 'done' },
    ]);
  });

  it('auto-completes the linked habit when finishing with markTaskDone', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:00:30.000Z'));
    const date = new Date('2026-11-21T00:00:00.000Z');
    const { prisma, mocks } = createPrisma();
    mocks.tx.$queryRaw.mockImplementation((strings: unknown) => {
      const sql = rawSql(strings);
      if (sql.includes('FOR UPDATE')) {
        return Promise.resolve([{ id: 'session-1' }]);
      }
      return Promise.resolve([]);
    });
    mocks.tx.focusSession.findFirst.mockResolvedValue(sessionRow());
    mocks.tx.focusSession.update.mockResolvedValue(
      sessionRow({ status: 'completed', endedAt: new Date() }),
    );
    mocks.tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: 'habit-1',
      date,
      status: 'planned',
    });
    mocks.tx.dailyPlannerTask.update.mockResolvedValue({
      id: 'task-1',
      habitId: 'habit-1',
      date,
      status: 'done',
    });
    const service = new FocusService(prisma);

    await service.finishSession(user, 'session-1', true);

    expect(mocks.tx.completion.upsert).toHaveBeenCalledWith({
      where: { habitId_date: { habitId: 'habit-1', date } },
      create: {
        userId: user.id,
        habitId: 'habit-1',
        date,
        completed: true,
        source: 'task',
      },
      update: { completed: true, updatedAt: expect.any(Date) },
    });
  });

  it('marks an already-completed session task done and syncs its habit', async () => {
    const date = new Date('2026-11-21T00:00:00.000Z');
    const { prisma, mocks } = createPrisma();
    mocks.tx.$queryRaw.mockResolvedValue([{ id: 'session-1' }]);
    mocks.tx.focusSession.findFirst.mockResolvedValue(
      sessionRow({
        status: 'completed',
        endedAt: new Date('2026-11-21T10:05:00.000Z'),
      }),
    );
    mocks.tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: 'habit-1',
      date,
      status: 'planned',
    });
    mocks.tx.dailyPlannerTask.update.mockResolvedValue({
      id: 'task-1',
      habitId: 'habit-1',
      date,
      status: 'done',
    });
    const service = new FocusService(prisma);

    const result = await service.finishSession(user, 'session-1', true);

    expect(mocks.tx.dailyPlannerTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      data: { status: 'done', updatedAt: expect.any(Date) },
      select: taskHabitSelect,
    });
    expect(mocks.tx.completion.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          source: 'task',
          completed: true,
          habitId: 'habit-1',
        }),
      }),
    );
    expect(result.taskUpdates).toEqual([{ id: 'task-1', status: 'done' }]);
  });

  it('keeps the synced task update on heartbeat', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:01:30.000Z'));
    const { prisma, mocks } = createPrisma();
    mocks.tx.$queryRaw.mockImplementation((strings: unknown) => {
      const sql = rawSql(strings);
      if (sql.includes('FOR UPDATE')) {
        return Promise.resolve([{ id: 'session-1' }]);
      }
      if (sql.includes('UPDATE "daily_planner_tasks"')) {
        return Promise.resolve([{ duration_minutes: 5 }]);
      }
      return Promise.resolve([]);
    });
    mocks.tx.focusSession.findFirst.mockResolvedValue(sessionRow());
    mocks.tx.focusSession.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.focusSession.update.mockResolvedValue(
      sessionRow({
        accumulatedSeconds: 90,
        reportedSeconds: 60,
        updatedAt: new Date('2026-11-21T10:01:30.000Z'),
      }),
    );
    const service = new FocusService(prisma);

    const result = await service.heartbeat(user, 'session-1');

    expect(mocks.tx.focusSession.update).toHaveBeenCalledWith({
      where: { id: 'session-1', userId: user.id },
      data: expect.objectContaining({
        accumulatedSeconds: 90,
        reportedSeconds: 60,
        segmentStartedAt: new Date('2026-11-21T10:01:30.000Z'),
      }),
      include: expect.any(Object),
    });
    expect(result.taskUpdates).toEqual([
      { id: 'task-1', durationMinutes: 5 },
    ]);
  });
});
