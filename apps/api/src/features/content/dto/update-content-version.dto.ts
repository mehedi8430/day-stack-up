import { z } from 'zod';

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD.')
  .nullable();
const timeSchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'Time must use HH:MM.')
  .nullable();
const httpUrlSchema = z
  .string()
  .trim()
  .url('Enter a valid HTTP or HTTPS URL.')
  .refine((value) => ['http:', 'https:'].includes(new URL(value).protocol));

export const updateContentVersionSchema = z.object({
  expectedRevision: z.number().int().min(1),
  format: z.string().trim().nullable().optional(),
  draftText: z.string().max(50000).nullable().optional(),
  plannedDate: dateSchema.optional(),
  plannedTime: timeSchema.optional(),
  actualDate: dateSchema.optional(),
  actualTime: timeSchema.optional(),
  timeZone: z.string().optional(),
  postUrl: httpUrlSchema.nullable().optional(),
  reviewDueDate: dateSchema.optional(),
  learningNote: z.string().trim().nullable().optional(),
});

export type UpdateContentVersionDto = z.infer<
  typeof updateContentVersionSchema
>;
