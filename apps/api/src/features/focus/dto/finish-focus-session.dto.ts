import { z } from 'zod';

export const finishFocusSessionSchema = z.object({
  markTaskDone: z.boolean().default(false),
});

export type FinishFocusSessionDto = z.infer<typeof finishFocusSessionSchema>;
