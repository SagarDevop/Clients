import { z } from 'zod';

export const createSubscriptionSchema = z.object({
  clientId: z.string().min(1, 'Client ID is required'),
  packageId: z.string().min(1, 'Package ID is required'),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2020).max(2100),
});

export const updateSubscriptionSchema = z.object({
  subscriptionStatus: z.enum(['ACTIVE', 'PAUSED', 'COMPLETED']).optional(),
  packageId: z.string().min(1).optional(),
  packageSnapshot: z
    .object({
      name: z.string().trim().min(1).max(100),
      reels: z.coerce.number().int().min(0).max(500),
      staticPosts: z.coerce.number().int().min(0).max(500),
      carousels: z.coerce.number().int().min(0).max(500),
      stories: z.coerce.number().int().min(0).max(1000),
      other: z.coerce.number().int().min(0).max(500),
    })
    .optional(),
});
