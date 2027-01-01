import type { PlannerTask } from "./planner-types";

export type TaskHabitSnapshot = Pick<
  PlannerTask,
  "id" | "habitId" | "date" | "status"
>;

export interface HabitCompletionTarget {
  habitId: string;
  date: string;
}

export interface TaskHabitCompletionEffects {
  markCompleted: HabitCompletionTarget[];
  stopFeeding: HabitCompletionTarget[];
}

function isDoneWithHabit(
  task: TaskHabitSnapshot | null,
): task is TaskHabitSnapshot & { habitId: string } {
  return task !== null && task.status === "done" && task.habitId !== null;
}

/**
 * Mirrors the server's task-to-habit completion sync so client stores stay in
 * step without waiting for a page reload.
 */
export function getTaskHabitCompletionEffects(
  before: TaskHabitSnapshot | null,
  after: TaskHabitSnapshot | null,
  tasksAfter: TaskHabitSnapshot[],
): TaskHabitCompletionEffects {
  const markCompleted: HabitCompletionTarget[] = [];
  const stopFeeding: HabitCompletionTarget[] = [];
  const beforeDone = isDoneWithHabit(before) ? before : null;
  const afterDone = isDoneWithHabit(after) ? after : null;

  if (beforeDone) {
    const stoppedFeeding =
      after === null ||
      after.status !== "done" ||
      after.habitId !== beforeDone.habitId ||
      after.date !== beforeDone.date;

    if (stoppedFeeding) {
      const otherDoneTask = tasksAfter.some(
        (task) =>
          task.id !== beforeDone.id &&
          task.status === "done" &&
          task.habitId === beforeDone.habitId &&
          task.date === beforeDone.date,
      );
      if (!otherDoneTask) {
        stopFeeding.push({
          habitId: beforeDone.habitId,
          date: beforeDone.date,
        });
      }
    }
  }

  if (afterDone) {
    const startedFeeding =
      before === null ||
      before.status !== "done" ||
      before.habitId !== afterDone.habitId ||
      before.date !== afterDone.date;

    if (startedFeeding) {
      markCompleted.push({
        habitId: afterDone.habitId,
        date: afterDone.date,
      });
    }
  }

  return { markCompleted, stopFeeding };
}
