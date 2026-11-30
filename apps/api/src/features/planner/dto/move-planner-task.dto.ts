import { z } from 'zod';
import { dateStringSchema } from '../../../common/zod-schemas.js';

export const movePlannerTaskSchema = z.object({
  date: dateStringSchema,
});

export type MovePlannerTaskDto = z.infer<typeof movePlannerTaskSchema>;
