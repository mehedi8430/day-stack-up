import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import { WEEKLY_TARGET_ERROR } from '../../common/api-contracts.js';
import type { PrismaService } from '../../database/prisma.service.js';
import { HabitsService } from './habits.service.js';

const user: AuthenticatedUser = { id: 'user-1', email: 'user@example.com' };

const habitRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'habit-1',
  userId: user.id,
  name: 'Read',
  goal: '20 pages',
  notes: null,
  category: 'health',
  sortOrder: 0,
  createdAt: new Date('2026-10-01T00:00:00.000Z'),
  weeklyTarget: 7,
  archivedOn: null,
  ...overrides,
});

function createPrisma() {
  const tx = {
    habit: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    habitSchedule: {
      findMany: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
  const mocks = {
    habit: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    completion: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    habitSchedule: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };

  return { prisma: mocks as unknown as PrismaService, mocks, tx };
}

describe('HabitsService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('scopes initial data reads to the authenticated user', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findMany.mockResolvedValue([
      {
        id: 'habit-1',
        name: 'Read',
        goal: '20 pages',
        notes: null,
        category: 'health',
        sortOrder: 0,
        createdAt: new Date('2026-11-01T00:00:00.000Z'),
        weeklyTarget: 7,
        archivedOn: null,
      },
    ]);
    mocks.completion.findMany.mockResolvedValue([
      {
        habitId: 'habit-1',
        date: new Date('2026-11-21T00:00:00.000Z'),
        completed: true,
      },
    ]);
    mocks.habitSchedule.findMany.mockResolvedValue([
      {
        habitId: 'habit-1',
        startsOn: new Date('2026-11-01T00:00:00.000Z'),
        weeklyTarget: 7,
      },
    ]);
    const service = new HabitsService(prisma);

    const result = await service.getInitialData(user);

    expect(mocks.habit.findMany).toHaveBeenCalledWith({
      where: { userId: user.id },
      orderBy: { sortOrder: 'asc' },
    });
    expect(mocks.completion.findMany).toHaveBeenCalledWith({
      where: { userId: user.id },
    });
    expect(mocks.habitSchedule.findMany).toHaveBeenCalledWith({
      where: { userId: user.id },
      orderBy: [{ habitId: 'asc' }, { startsOn: 'asc' }],
    });
    expect(result).toEqual({
      user,
      habits: [
        {
          id: 'habit-1',
          name: 'Read',
          goal: '20 pages',
          notes: null,
          category: 'health',
          order: 0,
          createdAt: '2026-11-01T00:00:00.000Z',
          weeklyTarget: 7,
          archivedOn: null,
        },
      ],
      completions: [
        {
          habit_id: 'habit-1',
          date: '2026-11-21',
          completed: true,
        },
      ],
      schedules: [
        {
          habit_id: 'habit-1',
          starts_on: '2026-11-01',
          weekly_target: 7,
        },
      ],
    });
  });

  it('rejects an invalid weekly target before querying the database', async () => {
    const { prisma, mocks } = createPrisma();
    const service = new HabitsService(prisma);

    await expect(
      service.addHabit(user, {
        name: 'Read',
        category: 'health',
        goal: '',
        weeklyTarget: 8,
      }),
    ).rejects.toThrow(new BadRequestException(WEEKLY_TARGET_ERROR));
    expect(mocks.habit.findFirst).not.toHaveBeenCalled();
    expect(mocks.$transaction).not.toHaveBeenCalled();
  });

  it('creates a habit and its first schedule in one transaction', async () => {
    const { prisma, mocks, tx } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ sortOrder: 2 });
    tx.habit.create.mockResolvedValue({
      id: 'habit-1',
      name: 'Read',
      category: 'health',
      goal: '20 pages',
      notes: null,
      sortOrder: 3,
      createdAt: new Date('2026-11-21T00:00:00.000Z'),
      weeklyTarget: 5,
      archivedOn: null,
    });
    const service = new HabitsService(prisma);

    const result = await service.addHabit(user, {
      name: 'Read',
      category: 'health',
      goal: '20 pages',
      weeklyTarget: 5,
    });

    expect(mocks.habit.findFirst).toHaveBeenCalledWith({
      where: { userId: user.id },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    expect(mocks.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.habit.create).toHaveBeenCalledWith({
      data: {
        userId: user.id,
        name: 'Read',
        category: 'health',
        goal: '20 pages',
        sortOrder: 3,
        weeklyTarget: 5,
      },
    });
    expect(tx.habitSchedule.create).toHaveBeenCalledWith({
      data: {
        userId: user.id,
        habitId: 'habit-1',
        startsOn: new Date('2026-11-21T00:00:00.000Z'),
        weeklyTarget: 5,
      },
    });
    expect(result).toEqual({
      success: true,
      habit: {
        id: 'habit-1',
        name: 'Read',
        goal: '20 pages',
        notes: null,
        category: 'health',
        order: 3,
        createdAt: '2026-11-21T00:00:00.000Z',
        weeklyTarget: 5,
        archivedOn: null,
      },
    });
  });

  it('maps archivedOn as a yyyy-mm-dd date key', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findMany.mockResolvedValue([
      {
        id: 'habit-1',
        name: 'Read',
        goal: '',
        notes: null,
        category: 'health',
        sortOrder: 0,
        createdAt: new Date('2026-10-01T00:00:00.000Z'),
        weeklyTarget: 7,
        archivedOn: new Date('2026-10-17T00:00:00.000Z'),
      },
    ]);
    mocks.completion.findMany.mockResolvedValue([]);
    mocks.habitSchedule.findMany.mockResolvedValue([]);
    const service = new HabitsService(prisma);

    const result = await service.getInitialData(user);

    expect(result.habits[0]).toEqual(
      expect.objectContaining({ archivedOn: '2026-10-17' }),
    );
  });

  it('archives a habit effective from the current UTC week Saturday', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-18T12:00:00.000Z'));
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue(habitRow());
    mocks.habit.update.mockResolvedValue(
      habitRow({ archivedOn: new Date('2026-11-14T00:00:00.000Z') }),
    );
    const service = new HabitsService(prisma);

    const result = await service.archiveHabit(user, 'habit-1');

    expect(mocks.habit.findFirst).toHaveBeenCalledWith({
      where: { id: 'habit-1', userId: user.id },
    });
    expect(mocks.habit.update).toHaveBeenCalledWith({
      where: { id: 'habit-1', userId: user.id },
      data: { archivedOn: new Date('2026-11-14T00:00:00.000Z') },
    });
    expect(result).toEqual({
      success: true,
      habit: expect.objectContaining({ archivedOn: '2026-11-14' }),
    });
  });

  it('archive is idempotent for an already archived habit', async () => {
    const { prisma, mocks } = createPrisma();
    const archived = habitRow({ archivedOn: new Date('2026-11-07T00:00:00.000Z') });
    mocks.habit.findFirst.mockResolvedValue(archived);
    const service = new HabitsService(prisma);

    const result = await service.archiveHabit(user, 'habit-1');

    expect(mocks.habit.update).not.toHaveBeenCalled();
    expect(result.habit.archivedOn).toBe('2026-11-07');
  });

  it('rejects archiving a missing or foreign habit without updating', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue(null);
    const service = new HabitsService(prisma);

    await expect(service.archiveHabit(user, 'habit-other')).rejects.toThrow(
      new NotFoundException('Habit not found.'),
    );
    expect(mocks.habit.update).not.toHaveBeenCalled();
  });

  it('restores a habit with archivedOn cleared and appends order', async () => {
    const { prisma, tx } = createPrisma();
    const archived = habitRow({ archivedOn: new Date('2026-11-14T00:00:00.000Z') });
    tx.habit.findFirst
      .mockResolvedValueOnce(archived)
      .mockResolvedValueOnce({ sortOrder: 4 });
    tx.habit.update.mockResolvedValue(
      habitRow({ archivedOn: null, sortOrder: 5 }),
    );
    const service = new HabitsService(prisma);

    const result = await service.restoreHabit(user, 'habit-1');

    expect(tx.habit.findFirst).toHaveBeenNthCalledWith(1, {
      where: { id: 'habit-1', userId: user.id },
    });
    expect(tx.habit.findFirst).toHaveBeenNthCalledWith(2, {
      where: { userId: user.id },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    expect(tx.habit.update).toHaveBeenCalledWith({
      where: { id: 'habit-1', userId: user.id },
      data: { archivedOn: null, sortOrder: 5 },
    });
    expect(result.habit).toEqual(
      expect.objectContaining({ archivedOn: null, order: 5 }),
    );
  });

  it('restore is idempotent for an active habit and rejects missing habits', async () => {
    const { prisma, tx } = createPrisma();
    tx.habit.findFirst.mockResolvedValueOnce(habitRow());
    const service = new HabitsService(prisma);

    const result = await service.restoreHabit(user, 'habit-1');
    expect(result.habit.archivedOn).toBe(null);
    expect(tx.habit.update).not.toHaveBeenCalled();

    tx.habit.findFirst.mockResolvedValueOnce(null);
    await expect(service.restoreHabit(user, 'habit-other')).rejects.toThrow(
      new NotFoundException('Habit not found.'),
    );
  });

  it('consolidates the current Saturday–Friday schedule when the target changes', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-18T12:00:00.000Z'));
    const { prisma, mocks, tx } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ weeklyTarget: 3 });
    tx.habitSchedule.findMany.mockResolvedValue([
      {
        id: 'schedule-start',
        startsOn: new Date('2026-11-14T00:00:00.000Z'),
      },
      {
        id: 'schedule-obsolete',
        startsOn: new Date('2026-11-17T00:00:00.000Z'),
      },
    ]);
    const service = new HabitsService(prisma);

    await service.updateHabit(user, 'habit-1', {
      name: 'Read',
      category: 'health',
      goal: '',
      weeklyTarget: 7,
    });

    expect(tx.habit.update).toHaveBeenCalledWith({
      where: { id: 'habit-1', userId: user.id },
      data: {
        name: 'Read',
        category: 'health',
        goal: '',
        weeklyTarget: 7,
      },
    });
    expect(tx.habitSchedule.findMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        habitId: 'habit-1',
        startsOn: {
          gte: new Date('2026-11-14T00:00:00.000Z'),
          lt: new Date('2026-11-21T00:00:00.000Z'),
        },
      },
    });
    expect(tx.habitSchedule.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'schedule-start',
        userId: user.id,
        habitId: 'habit-1',
      },
      data: { weeklyTarget: 7 },
    });
    expect(tx.habitSchedule.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        habitId: 'habit-1',
        id: { in: ['schedule-obsolete'] },
      },
    });
  });

  it('deletes a completed toggle row with user scope', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
    mocks.completion.findFirst.mockResolvedValue({
      id: 'completion-1',
      completed: true,
    });
    const service = new HabitsService(prisma);

    await service.toggleCompletion(user, {
      habitId: 'habit-1',
      date: '2026-11-21',
    });

    expect(mocks.completion.findFirst).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        habitId: 'habit-1',
        date: new Date('2026-11-21T00:00:00.000Z'),
      },
    });
    expect(mocks.completion.delete).toHaveBeenCalledWith({
      where: { id: 'completion-1', userId: user.id },
    });
  });

  it('creates a missing completion with the authenticated user id', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
    mocks.completion.findFirst.mockResolvedValue(null);
    const service = new HabitsService(prisma);

    await service.toggleCompletion(user, {
      habitId: 'habit-1',
      date: '2026-11-21',
    });

    expect(mocks.completion.create).toHaveBeenCalledWith({
      data: {
        userId: user.id,
        habitId: 'habit-1',
        date: new Date('2026-11-21T00:00:00.000Z'),
        completed: true,
        source: 'manual',
      },
    });
  });

  it('marks an existing incomplete completion as manual when toggled on', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
    mocks.completion.findFirst.mockResolvedValue({
      id: 'completion-1',
      completed: false,
    });
    const service = new HabitsService(prisma);

    await service.toggleCompletion(user, {
      habitId: 'habit-1',
      date: '2026-11-21',
    });

    expect(mocks.completion.update).toHaveBeenCalledWith({
      where: { id: 'completion-1', userId: user.id },
      data: {
        completed: true,
        source: 'manual',
        updatedAt: expect.any(Date),
      },
    });
  });

  it('marks a completion created with setCompletion as manual', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
    mocks.completion.findFirst.mockResolvedValue(null);
    const service = new HabitsService(prisma);

    await service.setCompletion(user, {
      habitId: 'habit-1',
      date: '2026-11-21',
      completed: true,
    });

    expect(mocks.completion.create).toHaveBeenCalledWith({
      data: {
        userId: user.id,
        habitId: 'habit-1',
        date: new Date('2026-11-21T00:00:00.000Z'),
        completed: true,
        source: 'manual',
      },
    });
  });

  it('marks an updated completion in setCompletion as manual', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
    mocks.completion.findFirst.mockResolvedValue({
      id: 'completion-1',
      completed: true,
    });
    const service = new HabitsService(prisma);

    await service.setCompletion(user, {
      habitId: 'habit-1',
      date: '2026-11-21',
      completed: true,
    });

    expect(mocks.completion.update).toHaveBeenCalledWith({
      where: { id: 'completion-1', userId: user.id },
      data: {
        completed: true,
        source: 'manual',
        updatedAt: expect.any(Date),
      },
    });
  });

  it('rejects a toggle for a habit the authenticated user does not own', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue(null);
    const service = new HabitsService(prisma);

    await expect(
      service.toggleCompletion(user, {
        habitId: 'habit-other-user',
        date: '2026-11-21',
      }),
    ).rejects.toThrow(new NotFoundException('Habit not found.'));
    expect(mocks.habit.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'habit-other-user', userId: user.id },
      }),
    );
    expect(mocks.completion.findFirst).not.toHaveBeenCalled();
    expect(mocks.completion.create).not.toHaveBeenCalled();
  });

  it('rejects an explicit set for a habit the authenticated user does not own', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue(null);
    const service = new HabitsService(prisma);

    await expect(
      service.setCompletion(user, {
        habitId: 'habit-other-user',
        date: '2026-11-21',
        completed: true,
      }),
    ).rejects.toThrow(new NotFoundException('Habit not found.'));
    expect(mocks.habit.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'habit-other-user', userId: user.id },
      }),
    );
    expect(mocks.completion.findFirst).not.toHaveBeenCalled();
    expect(mocks.completion.create).not.toHaveBeenCalled();
  });

  it('deletes completion rows with user scope when set to false', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
    const service = new HabitsService(prisma);

    await service.setCompletion(user, {
      habitId: 'habit-1',
      date: '2026-11-21',
      completed: false,
    });

    expect(mocks.completion.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        habitId: 'habit-1',
        date: new Date('2026-11-21T00:00:00.000Z'),
      },
    });
  });

  it('scopes habit deletion, reordering, and notes updates by user', async () => {
    const { prisma, mocks } = createPrisma();
    const service = new HabitsService(prisma);

    await service.deleteHabit(user, 'habit-1');
    await service.reorderHabits(user, ['habit-1', 'habit-2']);
    await service.saveNotes(user, 'habit-1', 'remember');

    expect(mocks.habit.delete).toHaveBeenCalledWith({
      where: { id: 'habit-1', userId: user.id },
    });
    expect(mocks.habit.update).toHaveBeenCalledWith({
      where: { id: 'habit-2', userId: user.id },
      data: { sortOrder: 1 },
    });
    expect(mocks.habit.update).toHaveBeenCalledWith({
      where: { id: 'habit-1', userId: user.id },
      data: { notes: 'remember' },
    });
  });
});
