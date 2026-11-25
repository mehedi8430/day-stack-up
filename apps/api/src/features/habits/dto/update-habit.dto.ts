import { z } from 'zod';
import {
  nonEmptyTitleSchema,
  weeklyTargetSchema,
} from '../../../common/zod-schemas.js';

export const updateHabitSchema = z.object({
  name: nonEmptyTitleSchema.optional(),
  category: z.string().optional(),
  goal: z.string().optional(),
  weeklyTarget: weeklyTargetSchema.optional(),
});

export type UpdateHabitDto = z.infer<typeof updateHabitSchema>;
