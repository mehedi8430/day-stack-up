import { z } from 'zod';
import { dateStringSchema } from '../../../common/zod-schemas.js';

export const getPlannerTasksQuerySchema = z.object({
  from: dateStringSchema,
  to: dateStringSchema,
});

export type GetPlannerTasksQueryDto = z.infer<
  typeof getPlannerTasksQuerySchema
>;
