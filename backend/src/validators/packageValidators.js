import { z } from 'zod';

const customServiceSchema = z.object({
  name: z.string().trim().min(1, 'Field name is required').max(80),
  count: z.coerce.number().int().min(0).max(500),
});

const deliverablesCountSchema = z.object({
  reels: z.coerce.number().int().min(0).max(500).default(0),
  staticPosts: z.coerce.number().int().min(0).max(500).default(0),
  carousels: z.coerce.number().int().min(0).max(500).optional().default(0),
  stories: z.coerce.number().int().min(0).max(1000).default(0),
  other: z.coerce.number().int().min(0).max(500).default(0),
  customServices: z.array(customServiceSchema).optional().default([]),
});

export const createPackageSchema = z.object({
  name: z.string().trim().min(2, 'Package name is required').max(100),
  description: z.string().trim().max(500).optional().default(''),
  deliverables: deliverablesCountSchema,
  isActive: z.boolean().optional().default(true),
});

export const updatePackageSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  deliverables: deliverablesCountSchema.optional(),
  isActive: z.boolean().optional(),
});
