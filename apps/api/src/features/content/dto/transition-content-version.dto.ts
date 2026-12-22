import { z } from 'zod';

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD.')
  .nullable()
  .optional();
const timeSchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'Time must use HH:MM.')
  .nullable()
  .optional();
const httpUrlSchema = z
  .string()
  .trim()
  .url('Enter a valid HTTP or HTTPS URL.')
  .refine((value) => ['http:', 'https:'].includes(new URL(value).protocol));

export const transitionContentVersionSchema = z.object({
  status: z.enum([
    'selected',
    'draft',
    'review',
    'scheduled',
    'published',
    'reviewed',
  ]),
  plannedDate: dateSchema,
  plannedTime: timeSchema,
  actualDate: dateSchema,
  actualTime: timeSchema,
  timeZone: z.string().optional(),
  postUrl: httpUrlSchema.nullable().optional(),
  learningNote: z.string().trim().nullable().optional(),
});

export type TransitionContentVersionDto = z.infer<
  typeof transitionContentVersionSchema
>;
