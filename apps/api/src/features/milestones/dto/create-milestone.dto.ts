import { z } from 'zod';
import {
  dateStringSchema,
  milestoneStatusSchema,
  nonEmptyTitleSchema,
} from '../../../common/zod-schemas.js';

export const createMilestoneSchema = z.object({
  title: nonEmptyTitleSchema,
  status: milestoneStatusSchema,
  startDate: dateStringSchema.nullable().optional(),
  targetDate: dateStringSchema.nullable().optional(),
  details: z.string().default(''),
  resources: z.string().default(''),
});

export type CreateMilestoneDto = z.infer<typeof createMilestoneSchema>;
