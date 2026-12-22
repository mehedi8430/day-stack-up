import { z } from 'zod';
import { idSchema } from '../../../common/zod-schemas.js';

export const createContentVersionsSchema = z.object({
  channelIds: z.array(idSchema).min(1).refine(
    (ids) => new Set(ids).size === ids.length,
    'Choose each channel only once.',
  ),
  idempotencyKey: z.string().uuid(),
});

export type CreateContentVersionsDto = z.infer<
  typeof createContentVersionsSchema
>;
