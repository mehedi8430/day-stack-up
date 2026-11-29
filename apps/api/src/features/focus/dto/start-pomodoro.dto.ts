import { z } from 'zod';
import { POMODORO_ERROR } from '../../../common/api-contracts.js';

export const startPomodoroSchema = z.object({
  focusMinutes: z
    .number()
    .refine((value) => Number.isInteger(value) && value >= 1 && value <= 120, {
      message: POMODORO_ERROR,
    }),
  shortBreakMinutes: z
    .number()
    .refine((value) => Number.isInteger(value) && value >= 1 && value <= 30, {
      message: POMODORO_ERROR,
    }),
  longBreakMinutes: z
    .number()
    .refine((value) => Number.isInteger(value) && value >= 1 && value <= 60, {
      message: POMODORO_ERROR,
    }),
});

export type StartPomodoroDto = z.infer<typeof startPomodoroSchema>;
