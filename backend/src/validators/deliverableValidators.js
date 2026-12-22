import { z } from 'zod';
import { DELIVERABLE_TYPES } from '../models/Deliverable.js';

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val),
    'Published URL must start with http:// or https://'
  )
  .optional()
  .default('');

export const createDeliverableSchema = z.object({
  clientId: z.string().min(1, 'Client ID is required'),
  subscriptionId: z.string().min(1, 'Subscription ID is required'),
  type: z.enum(DELIVERABLE_TYPES),
  slotNumber: z.coerce.number().int().min(1).max(5000).nullable().optional(),
  title: z.string().trim().min(2, 'Title is required').max(200),
  description: z.string().trim().max(2000).optional().default(''),
  scheduledDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
  internalNote: z.string().trim().max(1000).optional().default(''),
});

export const updateDeliverableSchema = z.object({
  type: z.enum(DELIVERABLE_TYPES).optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  scheduledDate: z.string().nullable().optional(),
  publishedDate: z.string().nullable().optional(),
  publishedUrl: optionalUrl.optional(),
  internalNote: z.string().trim().max(1000).optional(),
});

export const publishDeliverableSchema = z.object({
  publishedDate: z.string().min(1, 'Published date is required'),
  publishedUrl: optionalUrl,
});

export const quickDeliverSchema = z.object({
  clientId: z.string().min(1, 'Client ID is required'),
  subscriptionId: z.string().min(1, 'Subscription ID is required'),
  type: z.enum(DELIVERABLE_TYPES),
  customServiceName: z.string().trim().max(80).optional().default(''),
  slotNumber: z.coerce.number().int().min(1).max(5000).optional(),
  title: z.string().trim().max(200).optional().default(''),
  scheduledDate: z.string().nullable().optional(),
  publishedDate: z.string().optional(),
  publishedUrl: optionalUrl,
});
