import { z } from 'zod';
import { nonEmptyTitleSchema, weeklyTargetSchema } from "../../../common/zod-schemas.js";

export const addHabitSchema = z.object({
    name: nonEmptyTitleSchema,
    category: z.string().default('other'),
    goal: z.string().default(''),
    weeklyTarget: weeklyTargetSchema,
});

export type AddHabitDto = z.infer<typeof addHabitSchema>;