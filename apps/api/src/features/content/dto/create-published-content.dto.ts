import { z } from 'zod';
import { idSchema, nonEmptyTitleSchema } from '../../../common/zod-schemas.js';

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD.');
const timeSchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'Time must use HH:MM.')
  .optional();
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

export const createPublishedContentSchema = z.object({
  title: nonEmptyTitleSchema,
  channelId: idSchema,
  actualDate: dateSchema,
  actualTime: timeSchema,
  postUrl: httpUrlSchema,
  brief: z.string().trim().optional(),
  pillarId: idSchema.optional(),
  format: z.string().trim().optional(),
  timeZone: z.string().optional(),
  idempotencyKey: z.string().uuid(),
});

export type CreatePublishedContentDto = z.infer<
  typeof createPublishedContentSchema
>;
