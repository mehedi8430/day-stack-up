import { z } from 'zod';
import { addHabitSchema } from './add-habit.dto.js';

export const updateHabitSchema = addHabitSchema;

export type UpdateHabitDto = z.infer<typeof updateHabitSchema>;

// reference from nest docs schema based validation
// All properties optional, like PartialType()
// export const updateUserSchema = createUserSchema.partial();

// Only the listed properties, like PickType()
// export const changeEmailSchema = createUserSchema.pick({ email: true });

// Every property except the listed ones, like OmitType()
// export const publicProfileSchema = createUserSchema.omit({ password: true });

// Additional properties, like IntersectionType()
// export const createAdminSchema = createUserSchema.extend({
//   role: z.enum(['admin', 'editor']),
// });
