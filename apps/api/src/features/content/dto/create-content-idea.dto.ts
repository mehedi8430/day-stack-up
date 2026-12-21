import { z } from 'zod';
import { idSchema, nonEmptyTitleSchema } from '../../../common/zod-schemas.js';

const httpUrlSchema = z
  .string()
  .trim()
  .url('Enter a valid HTTP or HTTPS URL.')
  .refine((value) => {
    try {
      return ['http:', 'https:'].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, 'Enter a valid HTTP or HTTPS URL.');

export const createContentIdeaSchema = z.object({
  title: nonEmptyTitleSchema,
  brief: z.string().trim().optional(),
  pillarId: idSchema.optional(),
  evidenceNote: z.string().trim().optional(),
  evidenceLinks: z
    .array(
      z.object({
        url: httpUrlSchema,
        label: z.string().trim().optional(),
      }),
    )
    .default([]),
});

export type CreateContentIdeaDto = z.infer<typeof createContentIdeaSchema>;
