import { z } from 'zod';
import {
  DATE_ERROR,
  TITLE_ERROR,
  WEEKLY_TARGET_ERROR,
} from './api-contracts.js';

/**
 * Shared validation primitives used by more than one feature module.
 * Module-specific request schemas live in `features/<module>/dto/`.
 */

export const idSchema = z.uuid();
export const nonEmptyTitleSchema = z.string().trim().min(1, TITLE_ERROR);

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value: string): boolean {
  if (!dateRegex.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export const dateStringSchema = z.string().refine(isRealDate, DATE_ERROR);

export const weeklyTargetSchema = z
  .number({ error: WEEKLY_TARGET_ERROR })
  .int({ error: WEEKLY_TARGET_ERROR })
  .min(1, { error: WEEKLY_TARGET_ERROR })
  .max(7, { error: WEEKLY_TARGET_ERROR });

export const plannerPrioritySchema = z.enum(['low', 'medium', 'high']);
export const plannerStatusSchema = z.enum([
  'planned',
  'in_progress',
  'done',
  'skipped',
]);
export const milestoneStatusSchema = z.enum([
  'planned',
  'in_progress',
  'done',
  'skipped',
]);
