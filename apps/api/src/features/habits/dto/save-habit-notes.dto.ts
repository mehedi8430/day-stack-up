import { z } from 'zod';

export const saveHabitNotesSchema = z.object({
  notes: z.string().nullable(),
});

export type SaveHabitNotesDto = z.infer<typeof saveHabitNotesSchema>;
