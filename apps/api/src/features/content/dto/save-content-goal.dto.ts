import { z } from 'zod';

export const getContentGoalQuerySchema = z.object({
  timeZone: z.string().optional(),
});
export type GetContentGoalQueryDto = z.infer<
  typeof getContentGoalQuerySchema
>;

export const saveContentGoalSchema = z.object({
  weeklyTarget: z.number().int().min(1).max(50),
  timeZone: z.string().optional(),
});
export type SaveContentGoalDto = z.infer<typeof saveContentGoalSchema>;
