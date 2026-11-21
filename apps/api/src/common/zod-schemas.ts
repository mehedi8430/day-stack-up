import { z } from 'zod';
import {
  DATE_ERROR,
  POMODORO_ERROR,
  PLANNER_DURATION_ERROR,
  PLANNER_TIME_ERROR,
  SETTINGS_ERROR,
  TITLE_ERROR,
  WEEKLY_TARGET_ERROR,
} from './api-contracts.js';

const idSchema = z.string().min(1);
const nonEmptyTitleSchema = z.string().trim().min(1, TITLE_ERROR);

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value: string): boolean {
  if (!dateRegex.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const dateStringSchema = z
  .string()
  .refine(isRealDate, DATE_ERROR);

export const weeklyTargetSchema = z.custom<number>(
  (value) =>
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 7,
  { message: WEEKLY_TARGET_ERROR },
);

const plannerTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, PLANNER_TIME_ERROR);

const positiveDurationSchema = z.number().refine(
  (value) => Number.isInteger(value) && value >= 1,
  { message: PLANNER_DURATION_ERROR },
);

export const plannerPrioritySchema = z.enum(['low', 'medium', 'high']);
export const plannerStatusSchema = z.enum([
  'planned',
  'in_progress',
  'done',
  'skipped',
]);
export const milestoneStatusSchema = z.enum([
  'planned',
  'in_progress',
  'done',
  'skipped',
]);

export const habitCreateSchema = z.object({
  name: nonEmptyTitleSchema,
  category: z.string().default('other'),
  goal: z.string().default(''),
  weeklyTarget: weeklyTargetSchema,
});

export const habitUpdateSchema = habitCreateSchema;

export const habitReorderSchema = z.object({
  ids: z.array(idSchema),
});

export const completionToggleSchema = z.object({
  habitId: idSchema,
  date: dateStringSchema,
});

export const completionSetSchema = completionToggleSchema.extend({
  completed: z.boolean(),
});

export const notesSchema = z.object({
  notes: z.string().nullable(),
});

export const plannerTasksQuerySchema = z.object({
  from: dateStringSchema,
  to: dateStringSchema,
});

export const plannerTaskCreateSchema = z.object({
  title: nonEmptyTitleSchema,
  date: dateStringSchema,
  startTime: plannerTimeSchema.optional(),
  priority: plannerPrioritySchema,
  notes: z.string().optional(),
});

export const plannerTaskUpdateSchema = z.object({
  title: nonEmptyTitleSchema.optional(),
  startTime: plannerTimeSchema.nullable().optional(),
  durationMinutes: positiveDurationSchema.nullable().optional(),
  priority: plannerPrioritySchema.optional(),
  status: plannerStatusSchema.optional(),
  notes: z.string().nullable().optional(),
});

export const plannerTaskReorderSchema = z.object({
  ids: z.array(idSchema),
});

export const plannerTaskMoveSchema = z.object({
  date: dateStringSchema,
});

export const milestoneCreateSchema = z.object({
  title: nonEmptyTitleSchema,
  status: milestoneStatusSchema,
  startDate: dateStringSchema.nullable().optional(),
  targetDate: dateStringSchema.nullable().optional(),
  details: z.string().default(''),
  resources: z.string().default(''),
});

export const milestoneUpdateSchema = milestoneCreateSchema;

export const milestoneReorderSchema = z.object({
  ids: z.array(idSchema),
});

export const settingsSchema = z.object({
  dailyTargetMinutes: z.number().refine(
    (value) =>
      Number.isInteger(value) && value >= 15 && value <= 24 * 60 && value % 15 === 0,
    { message: SETTINGS_ERROR },
  ),
  workdaysPerWeek: z.number().refine(
    (value) => Number.isInteger(value) && value >= 1 && value <= 7,
    { message: SETTINGS_ERROR },
  ),
});

export const pomodoroSettingsSchema = z.object({
  focusMinutes: z.number().refine(
    (value) => Number.isInteger(value) && value >= 1 && value <= 120,
    { message: POMODORO_ERROR },
  ),
  shortBreakMinutes: z.number().refine(
    (value) => Number.isInteger(value) && value >= 1 && value <= 30,
    { message: POMODORO_ERROR },
  ),
  longBreakMinutes: z.number().refine(
    (value) => Number.isInteger(value) && value >= 1 && value <= 60,
    { message: POMODORO_ERROR },
  ),
});

export const focusSessionStartSchema = z.object({
  taskId: idSchema,
});

export const focusFinishSchema = z.object({
  markTaskDone: z.boolean().default(false),
});

export const focusResumeSchema = z.object({
  skipBreak: z.boolean().default(false),
});

export const analyticsQuerySchema = z.object({
  from: dateStringSchema,
  to: dateStringSchema,
});
