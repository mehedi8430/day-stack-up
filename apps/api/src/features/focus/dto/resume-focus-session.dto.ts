import { z } from 'zod';

export const resumeFocusSessionSchema = z.object({
  skipBreak: z.boolean().default(false),
});

export type ResumeFocusSessionDto = z.infer<typeof resumeFocusSessionSchema>;
