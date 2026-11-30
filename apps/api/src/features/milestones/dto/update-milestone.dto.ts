import { z } from 'zod';
import {
  dateStringSchema,
  milestoneStatusSchema,
  nonEmptyTitleSchema,
} from '../../../common/zod-schemas.js';

export const updateMilestoneSchema = z.object({
  title: nonEmptyTitleSchema.optional(),
  status: milestoneStatusSchema.optional(),
  startDate: dateStringSchema.nullable().optional(),
  targetDate: dateStringSchema.nullable().optional(),
  details: z.string().optional(),
  resources: z.string().optional(),
});

export type UpdateMilestoneDto = z.infer<typeof updateMilestoneSchema>;
