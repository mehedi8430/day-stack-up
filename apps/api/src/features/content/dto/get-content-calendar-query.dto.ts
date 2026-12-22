import { z } from 'zod';
import { idSchema } from '../../../common/zod-schemas.js';

export const getContentCalendarQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  timeZone: z.string().optional(),
  q: z.string().trim().optional(),
  channelId: idSchema.optional(),
  pillarId: idSchema.optional(),
  status: z
    .enum([
      'selected',
      'draft',
      'review',
      'scheduled',
      'published',
      'reviewed',
    ])
    .optional(),
});

export type GetContentCalendarQueryDto = z.infer<
  typeof getContentCalendarQuerySchema
>;
