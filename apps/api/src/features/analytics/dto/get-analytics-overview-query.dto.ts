import { z } from 'zod';
import { dateStringSchema } from '../../../common/zod-schemas.js';

export const getAnalyticsOverviewQuerySchema = z.object({
  from: dateStringSchema,
  to: dateStringSchema,
});

export type GetAnalyticsOverviewQueryDto = z.infer<
  typeof getAnalyticsOverviewQuerySchema
>;
