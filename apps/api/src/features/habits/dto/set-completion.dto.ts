import { z } from 'zod';
import { toggleCompletionSchema } from './toggle-completion.dto.js';

export const setCompletionSchema = toggleCompletionSchema.extend({
  completed: z.boolean(),
});

export type SetCompletionDto = z.infer<typeof setCompletionSchema>;
