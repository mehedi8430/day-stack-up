import { z } from 'zod';
import { PLANNER_TIME_ERROR } from '../../../common/api-contracts.js';
import {
  dateStringSchema,
  idSchema,
  nonEmptyTitleSchema,
  plannerPrioritySchema,
} from '../../../common/zod-schemas.js';

export const plannerTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, PLANNER_TIME_ERROR);

export const createPlannerTaskSchema = z.object({
  title: nonEmptyTitleSchema,
  date: dateStringSchema,
  startTime: plannerTimeSchema.optional(),
  priority: plannerPrioritySchema,
  notes: z.string().optional(),
  habitId: idSchema.nullable().optional(),
  isDeepWork: z.boolean().optional(),
});

export type CreatePlannerTaskDto = z.infer<typeof createPlannerTaskSchema>;
