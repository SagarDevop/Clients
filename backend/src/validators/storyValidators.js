import { z } from 'zod';

export const submitStoriesSchema = z.object({
  count: z.coerce.number().int().min(0, 'Story count cannot be negative').max(5000),
  note: z.string().trim().max(300).optional().default(''),
});

export const approveStoriesSchema = z.object({
  approvedCount: z.coerce.number().int().min(0, 'Approved count cannot be negative').max(5000).optional(),
  note: z.string().trim().max(300).optional().default(''),
});

export const correctStoriesSchema = z.object({
  submittedCount: z.coerce.number().int().min(0, 'Submitted count cannot be negative').max(5000),
  approvedCount: z.coerce.number().int().min(0, 'Approved count cannot be negative').max(5000),
  reason: z.string().trim().min(3, 'Correction reason is required').max(500),
});
