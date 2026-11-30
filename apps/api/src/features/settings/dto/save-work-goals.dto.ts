import { z } from 'zod';
import { SETTINGS_ERROR } from '../../../common/api-contracts.js';

export const saveWorkGoalsSchema = z.object({
  dailyTargetMinutes: z
    .number()
    .refine(
      (value) =>
        Number.isInteger(value) &&
        value >= 15 &&
        value <= 24 * 60 &&
        value % 15 === 0,
      { message: SETTINGS_ERROR },
    ),
  workdaysPerWeek: z
    .number()
    .refine((value) => Number.isInteger(value) && value >= 1 && value <= 7, {
      message: SETTINGS_ERROR,
    }),
});

export type SaveWorkGoalsDto = z.infer<typeof saveWorkGoalsSchema>;
