import { z } from 'zod';

export const setupContentSchema = z.object({
  timeZone: z.string().optional(),
});

export type SetupContentDto = z.infer<typeof setupContentSchema>;
