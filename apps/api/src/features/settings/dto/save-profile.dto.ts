import { z } from 'zod';
import { PROFILE_ERROR } from '../../../common/api-contracts.js';
import { isValidTimeZone } from '../../../common/timezone.js';

export const MAX_PROFILE_NAME_LENGTH = 80;

export const saveProfileSchema = z.object({
  name: z.string().trim().max(MAX_PROFILE_NAME_LENGTH, {
    message: PROFILE_ERROR,
  }),
  timezone: z
    .string()
    .refine(isValidTimeZone, { message: PROFILE_ERROR })
    .nullable(),
});

export type SaveProfileDto = z.infer<typeof saveProfileSchema>;
