import { z } from 'zod';
import { idSchema } from '../../../common/zod-schemas.js';

export const reorderPlannerTasksSchema = z.object({
  ids: z.array(idSchema),
});

export type ReorderPlannerTasksDto = z.infer<typeof reorderPlannerTasksSchema>;
