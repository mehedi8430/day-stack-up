import { z } from 'zod';
import { createMilestoneSchema } from './create-milestone.dto.js';

export const updateMilestoneSchema = createMilestoneSchema;

export type UpdateMilestoneDto = z.infer<typeof updateMilestoneSchema>;
