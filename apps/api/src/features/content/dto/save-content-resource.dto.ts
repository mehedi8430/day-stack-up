import { z } from 'zod';
import { idSchema } from '../../../common/zod-schemas.js';

const httpUrlSchema = z
  .string()
  .trim()
  .url('Enter a valid HTTP or HTTPS URL.')
  .refine((value) => ['http:', 'https:'].includes(new URL(value).protocol));

export const saveContentChannelSchema = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, 'Name is required.'),
  profileUrl: httpUrlSchema.nullable().optional(),
});
export type SaveContentChannelDto = z.infer<typeof saveContentChannelSchema>;

export const saveContentPillarSchema = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, 'Name is required.'),
  description: z.string().trim().nullable().optional(),
});
export type SaveContentPillarDto = z.infer<typeof saveContentPillarSchema>;

export const saveContentChecklistSchema = z.object({
  id: idSchema.optional(),
  label: z.string().trim().min(1, 'Name is required.'),
  position: z.number().int().min(0).optional(),
});
export type SaveContentChecklistDto = z.infer<
  typeof saveContentChecklistSchema
>;
