import { z } from 'zod';
import { idSchema } from '../../../common/zod-schemas.js';

export const startFocusSessionSchema = z.object({
  taskId: idSchema,
});

export type StartFocusSessionDto = z.infer<typeof startFocusSessionSchema>;
