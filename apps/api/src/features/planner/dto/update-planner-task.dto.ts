import { z } from 'zod';
import { PLANNER_DURATION_ERROR } from '../../../common/api-contracts.js';
import {
  idSchema,
  nonEmptyTitleSchema,
  plannerPrioritySchema,
  plannerStatusSchema,
} from '../../../common/zod-schemas.js';
import { plannerTimeSchema } from './create-planner-task.dto.js';

const positiveDurationSchema = z
  .number()
  .refine((value) => Number.isInteger(value) && value >= 1, {
    message: PLANNER_DURATION_ERROR,
  });

export const updatePlannerTaskSchema = z.object({
  title: nonEmptyTitleSchema.optional(),
  startTime: plannerTimeSchema.nullable().optional(),
  durationMinutes: positiveDurationSchema.nullable().optional(),
  priority: plannerPrioritySchema.optional(),
  status: plannerStatusSchema.optional(),
  notes: z.string().nullable().optional(),
  habitId: idSchema.nullable().optional(),
  isDeepWork: z.boolean().optional(),
});

export type UpdatePlannerTaskDto = z.infer<typeof updatePlannerTaskSchema>;
