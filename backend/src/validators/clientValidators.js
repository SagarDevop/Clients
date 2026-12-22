import { z } from 'zod';

export const createClientSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required').max(120),
  contactPerson: z.string().trim().min(2, 'Contact person is required').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().max(30).optional().default(''),
  businessCategory: z.string().trim().max(80).optional().default(''),
  logo: z.string().trim().max(500).optional().default(''),
  status: z.enum(['active', 'inactive']).optional().default('active'),
  packageId: z.string().min(1, 'Initial package is required'),
  monthlyFee: z.coerce.number().min(0, 'Package price cannot be negative').max(100000000).optional().default(0),
  currency: z.string().trim().min(1).max(10).optional().default('INR'),
  initialPassword: z.string().min(8, 'Password must be at least 8 characters').max(128).optional(),
});

export const updateClientSchema = z.object({
  businessName: z.string().trim().min(2).max(120).optional(),
  contactPerson: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  businessCategory: z.string().trim().max(80).optional(),
  logo: z.string().trim().max(500).optional(),
  defaultPackageId: z.string().min(1).optional(),
});

export const updateClientStatusSchema = z.object({
  status: z.enum(['active', 'inactive']),
});

export const resetClientPasswordSchema = z.object({
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128).optional(),
});
