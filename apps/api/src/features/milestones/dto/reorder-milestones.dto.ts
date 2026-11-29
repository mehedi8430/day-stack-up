import { z } from 'zod';
import { idSchema } from '../../../common/zod-schemas.js';

export const reorderMilestonesSchema = z.object({
  ids: z.array(idSchema),
});

export type ReorderMilestonesDto = z.infer<typeof reorderMilestonesSchema>;
