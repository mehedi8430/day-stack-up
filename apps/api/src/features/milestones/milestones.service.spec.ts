import { NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types.js';
import type { PrismaService } from '../../database/prisma.service.js';
import { MilestonesService } from './milestones.service.js';

const user: AuthenticatedUser = { id: 'user-1', email: 'user@example.com' };

const input = {
  title: 'First milestone',
  status: 'planned' as const,
  startDate: '2026-11-01',
  targetDate: '2026-12-01',
  details: 'details',
  resources: 'resources',
};

function milestoneRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'milestone-1',
    userId: user.id,
    habitId: 'habit-1',
    title: 'First milestone',
    status: 'planned',
    startDate: new Date('2026-11-01T00:00:00.000Z'),
    targetDate: new Date('2026-12-01T00:00:00.000Z'),
    details: 'details',
    resources: 'resources',
    sortOrder: 0,
    createdAt: new Date('2026-10-31T00:00:00.000Z'),
    updatedAt: new Date('2026-10-31T00:00:00.000Z'),
    ...overrides,
  };
}

function createPrisma() {
  const mocks = {
    habit: {
      findFirst: vi.fn(),
    },
    habitTopic: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };

  return { prisma: mocks as unknown as PrismaService, mocks };
}

describe('MilestonesService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns no milestones when the habit is not owned by the user', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue(null);
    mocks.habitTopic.findMany.mockResolvedValue([]);
    const service = new MilestonesService(prisma);

    const result = await service.getForHabit(user, 'habit-1');

    expect(mocks.habit.findFirst).toHaveBeenCalledWith({
      where: { id: 'habit-1', userId: user.id },
    });
    expect(mocks.habitTopic.findMany).toHaveBeenCalledWith({
      where: { habitId: 'habit-1', userId: user.id },
      orderBy: { sortOrder: 'asc' },
    });
    expect(result).toEqual({ habit: null, milestones: [] });
  });

  it('maps a habit and its milestones with date-only values', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({
      id: 'habit-1',
      name: 'Read',
      goal: '20 pages',
      category: 'mind',
    });
    mocks.habitTopic.findMany.mockResolvedValue([milestoneRow()]);
    const service = new MilestonesService(prisma);

    const result = await service.getForHabit(user, 'habit-1');

    expect(result).toEqual({
      habit: {
        id: 'habit-1',
        name: 'Read',
        goal: '20 pages',
        category: 'mind',
      },
      milestones: [
        {
          id: 'milestone-1',
          habitId: 'habit-1',
          title: 'First milestone',
          status: 'planned',
          startDate: '2026-11-01',
          targetDate: '2026-12-01',
          details: 'details',
          resources: 'resources',
          order: 0,
        },
      ],
    });
  });

  it('refuses to create a milestone on a habit the user does not own', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue(null);
    const service = new MilestonesService(prisma);

    await expect(service.create(user, 'habit-1', input)).rejects.toThrow(
      new NotFoundException('Habit not found'),
    );
    expect(mocks.habitTopic.create).not.toHaveBeenCalled();
  });

  it('appends a new milestone after the current highest sort order', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
    mocks.habitTopic.findFirst.mockResolvedValue({ sortOrder: 2 });
    mocks.habitTopic.create.mockResolvedValue(milestoneRow({ sortOrder: 3 }));
    const service = new MilestonesService(prisma);

    const result = await service.create(user, 'habit-1', input);

    expect(mocks.habitTopic.findFirst).toHaveBeenCalledWith({
      where: { habitId: 'habit-1', userId: user.id },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    expect(mocks.habitTopic.create).toHaveBeenCalledWith({
      data: {
        userId: user.id,
        habitId: 'habit-1',
        title: 'First milestone',
        status: 'planned',
        startDate: new Date('2026-11-01T00:00:00.000Z'),
        targetDate: new Date('2026-12-01T00:00:00.000Z'),
        details: 'details',
        resources: 'resources',
        sortOrder: 3,
      },
    });
    expect(result).toEqual({
      success: true,
      milestone: expect.objectContaining({ order: 3 }),
    });
  });

  it('updates a milestone with user scope and a fresh timestamp', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:00:00.000Z'));
    const { prisma, mocks } = createPrisma();
    mocks.habitTopic.update.mockResolvedValue(
      milestoneRow({ title: 'Renamed', status: 'done' }),
    );
    const service = new MilestonesService(prisma);

    const result = await service.update(user, 'milestone-1', {
      ...input,
      title: 'Renamed',
      status: 'done',
    });

    expect(mocks.habitTopic.update).toHaveBeenCalledWith({
      where: { id: 'milestone-1', userId: user.id },
      data: {
        title: 'Renamed',
        status: 'done',
        startDate: new Date('2026-11-01T00:00:00.000Z'),
        targetDate: new Date('2026-12-01T00:00:00.000Z'),
        details: 'details',
        resources: 'resources',
        updatedAt: new Date('2026-11-21T10:00:00.000Z'),
      },
    });
    expect(result).toEqual({
      success: true,
      milestone: expect.objectContaining({ title: 'Renamed', status: 'done' }),
    });
  });

  it('updates only the provided fields without clearing omitted dates', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:00:00.000Z'));
    const { prisma, mocks } = createPrisma();
    mocks.habitTopic.update.mockResolvedValue(
      milestoneRow({ title: 'Renamed' }),
    );
    const service = new MilestonesService(prisma);

    await service.update(user, 'milestone-1', { title: 'Renamed' });

    expect(mocks.habitTopic.update).toHaveBeenCalledWith({
      where: { id: 'milestone-1', userId: user.id },
      data: {
        title: 'Renamed',
        updatedAt: new Date('2026-11-21T10:00:00.000Z'),
      },
    });
  });

  it('clears a date when null is provided', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T10:00:00.000Z'));
    const { prisma, mocks } = createPrisma();
    mocks.habitTopic.update.mockResolvedValue(
      milestoneRow({ startDate: null }),
    );
    const service = new MilestonesService(prisma);

    await service.update(user, 'milestone-1', { startDate: null });

    expect(mocks.habitTopic.update).toHaveBeenCalledWith({
      where: { id: 'milestone-1', userId: user.id },
      data: {
        startDate: null,
        updatedAt: new Date('2026-11-21T10:00:00.000Z'),
      },
    });
  });

  it('deletes a milestone with user scope', async () => {
    const { prisma, mocks } = createPrisma();
    const service = new MilestonesService(prisma);

    await service.delete(user, 'milestone-1');

    expect(mocks.habitTopic.delete).toHaveBeenCalledWith({
      where: { id: 'milestone-1', userId: user.id },
    });
  });

  it('reorders milestones only within an owned habit', async () => {
    const { prisma, mocks } = createPrisma();
    mocks.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
    const service = new MilestonesService(prisma);

    const result = await service.reorder(user, 'habit-1', [
      'milestone-2',
      'milestone-1',
    ]);

    expect(mocks.habitTopic.update).toHaveBeenCalledWith({
      where: { id: 'milestone-2', userId: user.id },
      data: { sortOrder: 0 },
    });
    expect(mocks.habitTopic.update).toHaveBeenCalledWith({
      where: { id: 'milestone-1', userId: user.id },
      data: { sortOrder: 1 },
    });
    expect(result).toEqual({ success: true });
  });
});
