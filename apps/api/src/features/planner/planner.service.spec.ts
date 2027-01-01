import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  PLANNER_DURATION_ERROR,
  PLANNER_HABIT_ERROR,
  PLANNER_TIME_ERROR,
} from '../../common/api-contracts.js';
import type { PrismaService } from '../../database/prisma.service.js';
import { PlannerService } from './planner.service.js';

const user: AuthenticatedUser = { id: 'user-1', email: 'user@example.com' };

function taskRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'task-1',
    userId: user.id,
    title: 'Write tests',
    date: new Date('2026-11-21T00:00:00.000Z'),
    startTime: new Date('1970-01-01T09:30:00.000Z'),
    durationMinutes: null,
    priority: 'high',
    status: 'planned',
    notes: null,
    habitId: null,
    isDeepWork: false,
    position: 0,
    createdAt: new Date('2026-11-20T12:00:00.000Z'),
    updatedAt: new Date('2026-11-20T12:00:00.000Z'),
    ...overrides,
  };
}

function createPrisma() {
  const tx = {
    dailyPlannerTask: {
      findFirst: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    habit: {
      findFirst: vi.fn(),
    },
    completion: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
  const mocks = {
    dailyPlannerTask: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    habit: {
      findFirst: vi.fn(),
    },
    $transaction: vi.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };

  return { prisma: mocks as unknown as PrismaService, mocks, tx };
}

describe('PlannerService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads tasks with the authenticated user and date range scope', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.dailyPlannerTask.findMany.mockResolvedValue([
      taskRow({ startTime: '14:05:00' }),
      taskRow({ id: 'task-2', startTime: null, position: 1 }),
    ]);
    const service = new PlannerService(prisma);

    const result = await service.getTasks(user, {
      from: '2026-11-21',
      to: '2026-11-27',
    });

    expect(mocks.dailyPlannerTask.findMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        date: {
          gte: new Date('2026-11-21T00:00:00.000Z'),
          lte: new Date('2026-11-27T00:00:00.000Z'),
        },
      },
      orderBy: [{ date: 'asc' }, { position: 'asc' }],
    });
    expect(result.tasks).toEqual([
      expect.objectContaining({
        id: 'task-1',
        userId: user.id,
        startTime: '14:05',
        date: '2026-11-21',
      }),
      expect.objectContaining({ id: 'task-2', startTime: null }),
    ]);
  });

  it('maps deep work flag and habit link on tasks', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.dailyPlannerTask.findMany.mockResolvedValue([
      taskRow({ habitId: 'habit-1', isDeepWork: true }),
    ]);
    const service = new PlannerService(prisma);

    const result = await service.getTasks(user, {
      from: '2026-11-21',
      to: '2026-11-27',
    });

    expect(result.tasks[0]).toEqual(
      expect.objectContaining({ habitId: 'habit-1', isDeepWork: true }),
    );
  });

  it('rejects an invalid start time before querying the database', async () => {
    const { prisma, mocks } = createPrisma();
    const service = new PlannerService(prisma);

    await expect(
      service.createTask(user, {
        title: 'Write tests',
        date: '2026-11-21',
        startTime: '9:30',
        priority: 'high',
      }),
    ).rejects.toThrow(new BadRequestException(PLANNER_TIME_ERROR));
    expect(mocks.dailyPlannerTask.count).not.toHaveBeenCalled();
    expect(mocks.dailyPlannerTask.create).not.toHaveBeenCalled();
  });

  it('anchors start time at 1970-01-01 UTC and trims new task text', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.dailyPlannerTask.count.mockResolvedValue(2);
    mocks.dailyPlannerTask.create.mockResolvedValue(
      taskRow({ title: 'Write tests', notes: 'chapter 3', position: 2 }),
    );
    const service = new PlannerService(prisma);

    const result = await service.createTask(user, {
      title: '  Write tests  ',
      date: '2026-11-21',
      startTime: '09:30',
      priority: 'high',
      notes: '  chapter 3  ',
    });

    expect(mocks.dailyPlannerTask.count).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        date: new Date('2026-11-21T00:00:00.000Z'),
      },
    });
    expect(mocks.dailyPlannerTask.create).toHaveBeenCalledWith({
      data: {
        userId: user.id,
        title: 'Write tests',
        date: new Date('2026-11-21T00:00:00.000Z'),
        startTime: new Date('1970-01-01T09:30:00.000Z'),
        priority: 'high',
        notes: 'chapter 3',
        position: 2,
        habitId: null,
        isDeepWork: false,
      },
    });
    expect(result).toEqual({
      task: expect.objectContaining({ id: 'task-1', startTime: '09:30' }),
    });
  });

  it('creates a task with deep work flag and owned habit link', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
    mocks.dailyPlannerTask.count.mockResolvedValue(0);
    mocks.dailyPlannerTask.create.mockResolvedValue(
      taskRow({ habitId: 'habit-1', isDeepWork: true }),
    );
    const service = new PlannerService(prisma);

    await service.createTask(user, {
      title: 'Deep work block',
      date: '2026-11-21',
      priority: 'high',
      habitId: 'habit-1',
      isDeepWork: true,
    });

    expect(mocks.habit.findFirst).toHaveBeenCalledWith({
      where: { id: 'habit-1', userId: user.id },
      select: { id: true },
    });
    expect(mocks.dailyPlannerTask.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ habitId: 'habit-1', isDeepWork: true }),
    });
  });

  it('rejects linking a created task to a habit outside the user scope', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue(null);
    const service = new PlannerService(prisma);

    await expect(
      service.createTask(user, {
        title: 'Deep work block',
        date: '2026-11-21',
        priority: 'high',
        habitId: 'habit-other',
      }),
    ).rejects.toThrow(new NotFoundException(PLANNER_HABIT_ERROR));
    expect(mocks.dailyPlannerTask.count).not.toHaveBeenCalled();
    expect(mocks.dailyPlannerTask.create).not.toHaveBeenCalled();
  });

  it('rejects linking an updated task to a habit outside the user scope', async () => {
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: null,
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'planned',
    });
    tx.habit.findFirst.mockResolvedValue(null);
    const service = new PlannerService(prisma);

    await expect(
      service.updateTask(user, 'task-1', { habitId: 'habit-other' }),
    ).rejects.toThrow(new NotFoundException(PLANNER_HABIT_ERROR));
    expect(tx.dailyPlannerTask.update).not.toHaveBeenCalled();
  });

  it('rejects non-positive whole-minute durations before updating', async () => {
    const { prisma, mocks, tx } = createPrisma();
    const service = new PlannerService(prisma);

    await expect(
      service.updateTask(user, 'task-1', {
        durationMinutes: 1.5,
      }),
    ).rejects.toThrow(new BadRequestException(PLANNER_DURATION_ERROR));
    expect(mocks.$transaction).not.toHaveBeenCalled();
    expect(tx.dailyPlannerTask.update).not.toHaveBeenCalled();
  });

  it('rejects invalid start-time patches before updating', async () => {
    const { prisma, mocks, tx } = createPrisma();
    const service = new PlannerService(prisma);

    await expect(
      service.updateTask(user, 'task-1', {
        startTime: '24:00',
      }),
    ).rejects.toThrow(new BadRequestException(PLANNER_TIME_ERROR));
    expect(mocks.$transaction).not.toHaveBeenCalled();
    expect(tx.dailyPlannerTask.update).not.toHaveBeenCalled();
  });

  it('updates tasks with a fresh timestamp and user scope', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:00:00.000Z'));
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: null,
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'planned',
    });
    tx.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
    tx.dailyPlannerTask.update.mockResolvedValue(
      taskRow({
        title: 'Write chapter 3',
        status: 'in_progress',
        habitId: 'habit-1',
        isDeepWork: true,
      }),
    );
    const service = new PlannerService(prisma);

    const result = await service.updateTask(user, 'task-1', {
      title: '  Write chapter 3  ',
      status: 'in_progress',
      habitId: 'habit-1',
      isDeepWork: true,
    });

    expect(tx.dailyPlannerTask.findFirst).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      select: {
        id: true,
        habitId: true,
        date: true,
        status: true,
      },
    });
    expect(tx.habit.findFirst).toHaveBeenCalledWith({
      where: { id: 'habit-1', userId: user.id },
      select: { id: true },
    });
    expect(tx.dailyPlannerTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      data: {
        title: 'Write chapter 3',
        status: 'in_progress',
        habitId: 'habit-1',
        isDeepWork: true,
        updatedAt: new Date('2026-11-21T10:00:00.000Z'),
      },
    });
    expect(result).toEqual({
      task: expect.objectContaining({
        id: 'task-1',
        title: 'Write chapter 3',
        status: 'in_progress',
        habitId: 'habit-1',
        isDeepWork: true,
      }),
    });
  });

  it('clears a task habit link without revalidating ownership', async () => {
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: 'habit-1',
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'planned',
    });
    tx.dailyPlannerTask.update.mockResolvedValue(taskRow({ habitId: null }));
    const service = new PlannerService(prisma);

    await service.updateTask(user, 'task-1', { habitId: null });

    expect(tx.habit.findFirst).not.toHaveBeenCalled();
    expect(tx.dailyPlannerTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      data: {
        habitId: null,
        updatedAt: expect.any(Date),
      },
    });
  });

  it('auto-completes the linked habit when a task is marked done', async () => {
    const date = new Date('2026-11-21T00:00:00.000Z');
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: 'habit-1',
      date,
      status: 'planned',
    });
    tx.dailyPlannerTask.update.mockResolvedValue(
      taskRow({ habitId: 'habit-1', status: 'done' }),
    );
    const service = new PlannerService(prisma);

    await service.updateTask(user, 'task-1', { status: 'done' });

    expect(tx.completion.upsert).toHaveBeenCalledWith({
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

  it('clears auto completion when the last done task is reopened and keeps manual checks', async () => {
    const date = new Date('2026-11-21T00:00:00.000Z');
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst
      .mockResolvedValueOnce({
        id: 'task-1',
        habitId: 'habit-1',
        date,
        status: 'done',
      })
      .mockResolvedValueOnce(null);
    tx.dailyPlannerTask.update.mockResolvedValue(
      taskRow({ habitId: 'habit-1', status: 'in_progress' }),
    );
    const service = new PlannerService(prisma);

    await service.updateTask(user, 'task-1', { status: 'in_progress' });

    expect(tx.dailyPlannerTask.findFirst).toHaveBeenLastCalledWith({
      where: {
        userId: user.id,
        habitId: 'habit-1',
        date,
        status: 'done',
      },
      select: { id: true },
    });
    expect(tx.completion.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        habitId: 'habit-1',
        date,
        source: 'task',
      },
    });
  });

  it('keeps completion when another done task still feeds the habit', async () => {
    const date = new Date('2026-11-21T00:00:00.000Z');
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst
      .mockResolvedValueOnce({
        id: 'task-1',
        habitId: 'habit-1',
        date,
        status: 'done',
      })
      .mockResolvedValueOnce({ id: 'task-2' });
    tx.dailyPlannerTask.update.mockResolvedValue(
      taskRow({ habitId: 'habit-1', status: 'planned' }),
    );
    const service = new PlannerService(prisma);

    await service.updateTask(user, 'task-1', { status: 'planned' });

    expect(tx.completion.deleteMany).not.toHaveBeenCalled();
  });

  it('does not change completions when a done task edit leaves status and habit unchanged', async () => {
    const date = new Date('2026-11-21T00:00:00.000Z');
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: 'habit-1',
      date,
      status: 'done',
    });
    tx.dailyPlannerTask.update.mockResolvedValue(
      taskRow({ habitId: 'habit-1', status: 'done', title: 'Renamed' }),
    );
    const service = new PlannerService(prisma);

    await service.updateTask(user, 'task-1', { title: 'Renamed' });

    expect(tx.completion.upsert).not.toHaveBeenCalled();
    expect(tx.completion.deleteMany).not.toHaveBeenCalled();
  });

  it('refuses to delete a task with an open focus session', async () => {
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: null,
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'planned',
      focusSessions: [{ id: 'session-1' }],
    });
    const service = new PlannerService(prisma);

    await expect(service.deleteTask(user, 'task-1')).rejects.toThrow(
      new ConflictException('Finish the work timer before deleting this task'),
    );
    expect(tx.dailyPlannerTask.delete).not.toHaveBeenCalled();
  });

  it('deletes a task only within the authenticated user scope', async () => {
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: null,
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'planned',
      focusSessions: [],
    });
    const service = new PlannerService(prisma);

    await service.deleteTask(user, 'task-1');

    expect(tx.dailyPlannerTask.findFirst).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      select: {
        id: true,
        habitId: true,
        date: true,
        status: true,
        focusSessions: {
          where: { endedAt: null },
          select: { id: true },
          take: 1,
        },
      },
    });
    expect(tx.dailyPlannerTask.delete).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
    });
  });

  it('clears auto completion when a done linked task is deleted', async () => {
    const date = new Date('2026-11-21T00:00:00.000Z');
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst
      .mockResolvedValueOnce({
        id: 'task-1',
        habitId: 'habit-1',
        date,
        status: 'done',
        focusSessions: [],
      })
      .mockResolvedValueOnce(null);
    const service = new PlannerService(prisma);

    await service.deleteTask(user, 'task-1');

    expect(tx.dailyPlannerTask.delete).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
    });
    expect(tx.completion.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        habitId: 'habit-1',
        date,
        source: 'task',
      },
    });
  });

  it('reorders tasks with scoped updates and fresh timestamps', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:00:00.000Z'));
    const { prisma, mocks } = createPrisma();
    const service = new PlannerService(prisma);

    await service.reorderTasks(user, ['task-2', 'task-1']);

    expect(mocks.dailyPlannerTask.update).toHaveBeenCalledWith({
      where: { id: 'task-2', userId: user.id },
      data: { position: 0, updatedAt: new Date('2026-11-21T10:00:00.000Z') },
    });
    expect(mocks.dailyPlannerTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      data: { position: 1, updatedAt: new Date('2026-11-21T10:00:00.000Z') },
    });
  });

  it('refuses to move a task with logged time or an open session', async () => {
    const { prisma, tx } = createPrisma();
    const service = new PlannerService(prisma);

    tx.dailyPlannerTask.findFirst.mockResolvedValueOnce({
      id: 'task-1',
      habitId: null,
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'planned',
      durationMinutes: 0,
      focusSessions: [{ id: 'session-1' }],
    });
    await expect(service.moveTask(user, 'task-1', '2026-11-22')).rejects.toThrow(
      new ConflictException(
        'Finish the work timer before moving this task to another day',
      ),
    );

    tx.dailyPlannerTask.findFirst.mockResolvedValueOnce({
      id: 'task-1',
      habitId: null,
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'planned',
      durationMinutes: 15,
      focusSessions: [],
    });
    await expect(service.moveTask(user, 'task-1', '2026-11-22')).rejects.toThrow(
      new ConflictException(
        'Tasks with logged time cannot be moved to another day',
      ),
    );
    expect(tx.dailyPlannerTask.update).not.toHaveBeenCalled();
  });

  it('moves a task with reset status and position', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:00:00.000Z'));
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst.mockResolvedValue({
      id: 'task-1',
      habitId: null,
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'planned',
      durationMinutes: null,
      focusSessions: [],
    });
    tx.dailyPlannerTask.count.mockResolvedValue(3);
    tx.dailyPlannerTask.update.mockResolvedValue(
      taskRow({ date: new Date('2026-11-22T00:00:00.000Z'), position: 3 }),
    );
    const service = new PlannerService(prisma);

    const result = await service.moveTask(user, 'task-1', '2026-11-22');

    expect(tx.dailyPlannerTask.count).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        date: new Date('2026-11-22T00:00:00.000Z'),
      },
    });
    expect(tx.dailyPlannerTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      data: {
        date: new Date('2026-11-22T00:00:00.000Z'),
        status: 'planned',
        position: 3,
        updatedAt: new Date('2026-11-21T10:00:00.000Z'),
      },
    });
    expect(result).toEqual({
      task: expect.objectContaining({ id: 'task-1', date: '2026-11-22' }),
    });
  });

  it('clears old-date auto completion when a done linked task moves', async () => {
    const date = new Date('2026-11-21T00:00:00.000Z');
    const nextDate = new Date('2026-11-22T00:00:00.000Z');
    const { prisma, tx } = createPrisma();
    tx.dailyPlannerTask.findFirst
      .mockResolvedValueOnce({
        id: 'task-1',
        habitId: 'habit-1',
        date,
        status: 'done',
        durationMinutes: null,
        focusSessions: [],
      })
      .mockResolvedValueOnce(null);
    tx.dailyPlannerTask.count.mockResolvedValue(0);
    tx.dailyPlannerTask.update.mockResolvedValue(
      taskRow({ habitId: 'habit-1', date: nextDate, status: 'planned' }),
    );
    const service = new PlannerService(prisma);

    await service.moveTask(user, 'task-1', '2026-11-22');

    expect(tx.completion.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        habitId: 'habit-1',
        date,
        source: 'task',
      },
    });
    expect(tx.completion.upsert).not.toHaveBeenCalled();
  });
});
