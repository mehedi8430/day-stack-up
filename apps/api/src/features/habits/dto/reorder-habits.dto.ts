import { z } from 'zod';
import { idSchema } from '../../../common/zod-schemas.js';

export const reorderHabitsSchema = z.object({
  ids: z.array(idSchema),
});

export type ReorderHabitsDto = z.infer<typeof reorderHabitsSchema>;
