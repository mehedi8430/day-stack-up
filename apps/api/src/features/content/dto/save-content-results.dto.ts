import { z } from 'zod';

export const saveContentResultsSchema = z.object({
  learningNote: z.string().trim().nullable().optional(),
  metrics: z.array(
    z.object({
      name: z.string().trim().min(1),
      value: z.number().nonnegative(),
    }),
  ),
});

export type SaveContentResultsDto = z.infer<
  typeof saveContentResultsSchema
>;
