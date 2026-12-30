import { z } from 'zod';
import { idSchema } from '../../../common/zod-schemas.js';

const plannedDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD.');

export const createContentVersionsSchema = z.object({
  channelIds: z.array(idSchema).min(1).refine(
    (ids) => new Set(ids).size === ids.length,
    'Choose each channel only once.',
  ),
  idempotencyKey: z.string().uuid(),
  plannedDate: plannedDateSchema.optional(),
  timeZone: z.string().optional(),
});

export type CreateContentVersionsDto = z.infer<
  typeof createContentVersionsSchema
>;
