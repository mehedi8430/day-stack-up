import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import {
  PLANNER_DURATION_ERROR,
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
    position: 0,
    createdAt: new Date('2026-11-20T12:00:00.000Z'),
    updatedAt: new Date('2026-11-20T12:00:00.000Z'),
    ...overrides,
  };
}

function createPrisma() {
  const mocks = {
    dailyPlannerTask: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };

  return { prisma: mocks as unknown as PrismaService, mocks };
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
      },
    });
    expect(result).toEqual({
      task: expect.objectContaining({ id: 'task-1', startTime: '09:30' }),
    });
  });

  it('rejects non-positive whole-minute durations before updating', async () => {
    const { prisma, mocks } = createPrisma();
    const service = new PlannerService(prisma);

    await expect(
      service.updateTask(user, 'task-1', {
        durationMinutes: 1.5,
      }),
    ).rejects.toThrow(new BadRequestException(PLANNER_DURATION_ERROR));
    expect(mocks.dailyPlannerTask.update).not.toHaveBeenCalled();
  });

  it('rejects invalid start-time patches before updating', async () => {
    const { prisma, mocks } = createPrisma();
    const service = new PlannerService(prisma);

    await expect(
      service.updateTask(user, 'task-1', {
        startTime: '24:00',
      }),
    ).rejects.toThrow(new BadRequestException(PLANNER_TIME_ERROR));
    expect(mocks.dailyPlannerTask.update).not.toHaveBeenCalled();
  });

  it('updates tasks with a fresh timestamp and user scope', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:00:00.000Z'));
    const { prisma, mocks } = createPrisma();
    mocks.dailyPlannerTask.update.mockResolvedValue(
      taskRow({ title: 'Write chapter 3', status: 'in_progress' }),
    );
    const service = new PlannerService(prisma);

    const result = await service.updateTask(user, 'task-1', {
      title: '  Write chapter 3  ',
      status: 'in_progress',
    });

    expect(mocks.dailyPlannerTask.update).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      data: {
        title: 'Write chapter 3',
        status: 'in_progress',
        updatedAt: new Date('2026-11-21T10:00:00.000Z'),
      },
    });
    expect(result).toEqual({
      task: expect.objectContaining({
        id: 'task-1',
        title: 'Write chapter 3',
        status: 'in_progress',
      }),
    });
  });

  it('refuses to delete a task with an open focus session', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.dailyPlannerTask.findFirst.mockResolvedValue({
      focusSessions: [{ id: 'session-1' }],
    });
    const service = new PlannerService(prisma);

    await expect(service.deleteTask(user, 'task-1')).rejects.toThrow(
      new ConflictException('Finish the work timer before deleting this task'),
    );
    expect(mocks.dailyPlannerTask.delete).not.toHaveBeenCalled();
  });

  it('deletes a task only within the authenticated user scope', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.dailyPlannerTask.findFirst.mockResolvedValue({ focusSessions: [] });
    const service = new PlannerService(prisma);

    await service.deleteTask(user, 'task-1');

    expect(mocks.dailyPlannerTask.findFirst).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
      select: {
        focusSessions: {
          where: { endedAt: null },
          select: { id: true },
          take: 1,
        },
      },
    });
    expect(mocks.dailyPlannerTask.delete).toHaveBeenCalledWith({
      where: { id: 'task-1', userId: user.id },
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
    const { prisma, mocks } = createPrisma();
    const service = new PlannerService(prisma);

    mocks.dailyPlannerTask.findFirst.mockResolvedValueOnce({
      durationMinutes: 0,
      focusSessions: [{ id: 'session-1' }],
    });
    await expect(service.moveTask(user, 'task-1', '2026-11-22')).rejects.toThrow(
      new ConflictException(
        'Finish the work timer before moving this task to another day',
      ),
    );

    mocks.dailyPlannerTask.findFirst.mockResolvedValueOnce({
      durationMinutes: 15,
      focusSessions: [],
    });
    await expect(service.moveTask(user, 'task-1', '2026-11-22')).rejects.toThrow(
      new ConflictException(
        'Tasks with logged time cannot be moved to another day',
      ),
    );
    expect(mocks.dailyPlannerTask.update).not.toHaveBeenCalled();
  });

  it('moves a task with reset status and position', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:00:00.000Z'));
    const { prisma, mocks } = createPrisma();
    mocks.dailyPlannerTask.findFirst.mockResolvedValue({
      durationMinutes: null,
      focusSessions: [],
    });
    mocks.dailyPlannerTask.count.mockResolvedValue(3);
    mocks.dailyPlannerTask.update.mockResolvedValue(
      taskRow({ date: new Date('2026-11-22T00:00:00.000Z'), position: 3 }),
    );
    const service = new PlannerService(prisma);

    const result = await service.moveTask(user, 'task-1', '2026-11-22');

    expect(mocks.dailyPlannerTask.count).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        date: new Date('2026-11-22T00:00:00.000Z'),
      },
    });
    expect(mocks.dailyPlannerTask.update).toHaveBeenCalledWith({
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
});
