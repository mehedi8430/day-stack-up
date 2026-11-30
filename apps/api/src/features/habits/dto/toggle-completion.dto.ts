import { z } from 'zod';
import { dateStringSchema, idSchema } from '../../../common/zod-schemas.js';

export const toggleCompletionSchema = z.object({
  habitId: idSchema,
  date: dateStringSchema,
});

export type ToggleCompletionDto = z.infer<typeof toggleCompletionSchema>;
