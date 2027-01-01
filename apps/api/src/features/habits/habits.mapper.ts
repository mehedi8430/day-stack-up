import type {
  CompletionRow,
  HabitDto,
  HabitScheduleRow,
} from '../../common/api-contracts.js';

export function toDateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function mapHabit(habit: {
  id: string;
  name: string;
  goal: string;
  notes: string | null;
  category: string;
  sortOrder: number;
  createdAt: Date;
  weeklyTarget: number;
  archivedOn: Date | null;
}): HabitDto {
  return {
    id: habit.id,
    name: habit.name,
    goal: habit.goal,
    notes: habit.notes ?? null,
    category: habit.category,
    order: habit.sortOrder,
    createdAt: habit.createdAt.toISOString(),
    weeklyTarget: habit.weeklyTarget,
    archivedOn: habit.archivedOn ? toDateKey(habit.archivedOn) : null,
  };
}

export function mapCompletion(completion: {
  habitId: string;
  date: Date;
  completed: boolean;
}): CompletionRow {
  return {
    habit_id: completion.habitId,
    date: toDateKey(completion.date),
    completed: completion.completed,
  };
}

export function mapSchedule(schedule: {
  habitId: string;
  startsOn: Date;
  weeklyTarget: number;
}): HabitScheduleRow {
  return {
    habit_id: schedule.habitId,
    starts_on: toDateKey(schedule.startsOn),
    weekly_target: schedule.weeklyTarget,
  };
}
