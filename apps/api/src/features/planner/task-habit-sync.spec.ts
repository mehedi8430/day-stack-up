import type { Prisma } from '@prisma/client';
import {
  syncHabitCompletionsForTaskChange,
  type TaskHabitState,
} from './task-habit-sync.js';

const date = new Date('2026-11-21T00:00:00.000Z');
const planned: TaskHabitState = {
  id: 'task-1',
  habitId: 'habit-1',
  date,
  status: 'planned',
};
const done: TaskHabitState = { ...planned, status: 'done' };

function createTx() {
  const mocks = {
    dailyPlannerTask: {
      findFirst: vi.fn(),
    },
    completion: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  };

  return { tx: mocks as unknown as Prisma.TransactionClient, mocks };
}

describe('syncHabitCompletionsForTaskChange', () => {
  it('completes the linked habit when a task becomes done', async () => {
    const { tx, mocks } = createTx();

    await syncHabitCompletionsForTaskChange(tx, 'user-1', planned, done);

    expect(mocks.completion.upsert).toHaveBeenCalledWith({
      where: { habitId_date: { habitId: 'habit-1', date } },
      create: {
        userId: 'user-1',
        habitId: 'habit-1',
        date,
        completed: true,
        source: 'task',
      },
      update: { completed: true, updatedAt: expect.any(Date) },
    });
    expect(mocks.completion.deleteMany).not.toHaveBeenCalled();
  });

  it('leaves an unchanged done task alone', async () => {
    const { tx, mocks } = createTx();

    await syncHabitCompletionsForTaskChange(tx, 'user-1', done, done);

    expect(mocks.completion.upsert).not.toHaveBeenCalled();
    expect(mocks.completion.deleteMany).not.toHaveBeenCalled();
    expect(mocks.dailyPlannerTask.findFirst).not.toHaveBeenCalled();
  });

  it('keeps the completion when another done task still feeds the habit', async () => {
    const { tx, mocks } = createTx();
    mocks.dailyPlannerTask.findFirst.mockResolvedValue({ id: 'task-2' });

    await syncHabitCompletionsForTaskChange(tx, 'user-1', done, planned);

    expect(mocks.dailyPlannerTask.findFirst).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        habitId: 'habit-1',
        date,
        status: 'done',
      },
      select: { id: true },
    });
    expect(mocks.completion.deleteMany).not.toHaveBeenCalled();
  });

  it('clears only task-sourced completion when the last done linked task leaves done', async () => {
    const { tx, mocks } = createTx();
    mocks.dailyPlannerTask.findFirst.mockResolvedValue(null);

    await syncHabitCompletionsForTaskChange(tx, 'user-1', done, planned);

    expect(mocks.completion.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        habitId: 'habit-1',
        date,
        source: 'task',
      },
    });
  });

  it('moves a completion when a done task changes habit', async () => {
    const { tx, mocks } = createTx();
    mocks.dailyPlannerTask.findFirst.mockResolvedValue(null);

    await syncHabitCompletionsForTaskChange(tx, 'user-1', done, {
      ...done,
      habitId: 'habit-2',
    });

    expect(mocks.completion.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        habitId: 'habit-1',
        date,
        source: 'task',
      },
    });
    expect(mocks.completion.upsert).toHaveBeenCalledWith({
      where: { habitId_date: { habitId: 'habit-2', date } },
      create: {
        userId: 'user-1',
        habitId: 'habit-2',
        date,
        completed: true,
        source: 'task',
      },
      update: { completed: true, updatedAt: expect.any(Date) },
    });
  });

  it('clears the old date when a done task moves to another day', async () => {
    const { tx, mocks } = createTx();
    const nextDate = new Date('2026-11-22T00:00:00.000Z');
    mocks.dailyPlannerTask.findFirst.mockResolvedValue(null);

    await syncHabitCompletionsForTaskChange(tx, 'user-1', done, {
      ...done,
      date: nextDate,
      status: 'planned',
    });

    expect(mocks.completion.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        habitId: 'habit-1',
        date,
        source: 'task',
      },
    });
    expect(mocks.completion.upsert).not.toHaveBeenCalled();
  });
});
