import type {
  PlannerPriority,
  PlannerStatus,
  PlannerTask,
} from '../../common/api-contracts.js';

/**
 * Parses a planner "HH:mm" value into a Date anchored at 1970-01-01 UTC,
 * matching the wall-clock behavior of the existing web planner.
 */
export function parsePlannerTime(value: string): Date | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;

  return new Date(
    Date.UTC(1970, 0, 1, Number(match[1]), Number(match[2])),
  );
}

/** Formats a planner time Date (or PG time string) back to "HH:mm". */
export function formatPlannerTime(value: Date | string): string {
  if (typeof value === 'string') return value.slice(0, 5);

  const hours = value.getUTCHours().toString().padStart(2, '0');
  const minutes = value.getUTCMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function toDateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function mapPlannerTask(task: {
  id: string;
  userId: string;
  title: string;
  date: Date;
  startTime: Date | string | null;
  durationMinutes: number | null;
  priority: string;
  status: string;
  notes: string | null;
  position: number;
  habitId: string | null;
  isDeepWork: boolean;
  createdAt: Date;
  updatedAt: Date;
}): PlannerTask {
  return {
    id: task.id,
    userId: task.userId,
    title: task.title,
    date: toDateKey(task.date),
    startTime: task.startTime ? formatPlannerTime(task.startTime) : null,
    durationMinutes: task.durationMinutes ?? null,
    priority: task.priority as PlannerPriority,
    status: task.status as PlannerStatus,
    notes: task.notes ?? null,
    position: task.position,
    habitId: task.habitId ?? null,
    isDeepWork: task.isDeepWork,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}
