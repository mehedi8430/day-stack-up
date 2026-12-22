import { z } from 'zod';
import { idSchema } from '../../../common/zod-schemas.js';

export const getContentResourcesQuerySchema = z.object({
  cursor: idSchema.optional(),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  includeArchived: z
    .union([
      z.boolean(),
      z.enum(['true', 'false']).transform((value) => value === 'true'),
    ])
    .default(false),
});

export type GetContentResourcesQueryDto = z.infer<
  typeof getContentResourcesQuerySchema
>;
