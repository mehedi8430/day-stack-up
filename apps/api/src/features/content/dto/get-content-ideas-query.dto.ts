import { z } from 'zod';
import {
  dateStringSchema,
  idSchema,
} from '../../../common/zod-schemas.js';

const contentVersionStatusSchema = z.enum([
  'selected',
  'draft',
  'review',
  'scheduled',
  'published',
  'reviewed',
]);

export const getContentIdeasQuerySchema = z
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
    channelId: idSchema.optional(),
    pillarId: idSchema.optional(),
    status: contentVersionStatusSchema.optional(),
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

export type GetContentIdeasQueryDto = z.infer<
  typeof getContentIdeasQuerySchema
>;
