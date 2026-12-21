import { z } from 'zod';

export const getContentOverviewQuerySchema = z.object({
  timeZone: z.string().optional(),
});

export type GetContentOverviewQueryDto = z.infer<
  typeof getContentOverviewQuerySchema
>;
