import type { Prisma } from '@prisma/client';

export const taskHabitSelect = {
  id: true,
  habitId: true,
  date: true,
  status: true,
} satisfies Prisma.DailyPlannerTaskSelect;

export interface TaskHabitState {
  id: string;
  habitId: string | null;
  date: Date;
  status: string;
}

type DoneTaskWithHabit = TaskHabitState & { habitId: string };

function isDoneWithHabit(
  state: TaskHabitState | null,
): state is DoneTaskWithHabit {
  return state !== null && state.status === 'done' && state.habitId !== null;
}

export async function syncHabitCompletionsForTaskChange(
  tx: Prisma.TransactionClient,
  userId: string,
  before: TaskHabitState | null,
  after: TaskHabitState | null,
): Promise<void> {
  const beforeDone = isDoneWithHabit(before) ? before : null;
  const afterDone = isDoneWithHabit(after) ? after : null;

  if (beforeDone) {
    const stoppedFeeding =
      after === null ||
      after.status !== 'done' ||
      after.habitId !== beforeDone.habitId ||
      after.date.getTime() !== beforeDone.date.getTime();

    if (stoppedFeeding) {
      const otherDoneTask = await tx.dailyPlannerTask.findFirst({
        where: {
          userId,
          habitId: beforeDone.habitId,
          date: beforeDone.date,
          status: 'done',
        },
        select: { id: true },
      });
      if (!otherDoneTask) {
        await tx.completion.deleteMany({
          where: {
            userId,
            habitId: beforeDone.habitId,
            date: beforeDone.date,
            source: 'task',
          },
        });
      }
    }
  }

  if (afterDone) {
    const startedFeeding =
      before === null ||
      before.status !== 'done' ||
      before.habitId !== afterDone.habitId ||
      before.date.getTime() !== afterDone.date.getTime();

    if (startedFeeding) {
      await tx.completion.upsert({
        where: {
          habitId_date: { habitId: afterDone.habitId, date: afterDone.date },
        },
        create: {
          userId,
          habitId: afterDone.habitId,
          date: afterDone.date,
          completed: true,
          source: 'task',
        },
        update: { completed: true, updatedAt: new Date() },
      });
    }
  }
}
