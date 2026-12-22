import { z } from 'zod';
import {
  dateStringSchema,
  idSchema,
} from '../../../common/zod-schemas.js';

const statusSchema = z.enum([
  'selected',
  'draft',
  'review',
  'scheduled',
  'published',
  'reviewed',
]);

export const getContentVersionsQuerySchema = z
  .object({
    cursor: z.string().min(1).max(512).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
    includeArchived: z
      .union([
        z.boolean(),
        z.enum(['true', 'false']).transform((value) => value === 'true'),
      ])
      .default(false),
    q: z.string().trim().optional(),
    ideaId: idSchema.optional(),
    channelId: idSchema.optional(),
    pillarId: idSchema.optional(),
    status: statusSchema.optional(),
    from: dateStringSchema.optional(),
    to: dateStringSchema.optional(),
  })
  .superRefine((query, context) => {
    if (query.from && query.to && query.from > query.to) {
      context.addIssue({
        code: 'custom',
        path: ['to'],
        message: 'The end date must not precede the start date.',
      });
    }
  });

export type GetContentVersionsQueryDto = z.infer<
  typeof getContentVersionsQuerySchema
>;
