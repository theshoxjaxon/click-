import { z } from 'zod';

export const idSchema = z.coerce.number().int().positive();

export const applySchema = z.strictObject({
  productId: z.number().int().positive(),
  amount: z.number().positive().max(1e12),
  termMonths: z.number().int().positive().max(360),
});
export type Apply = z.infer<typeof applySchema>;

export const paymentSchema = z.strictObject({
  amount: z
    .number()
    .positive()
    .max(1e12)
    .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, {
      message: "Summa ko'pi bilan 2 kasr xonali bo'lishi kerak",
    }),
});
export type Payment = z.infer<typeof paymentSchema>;

export const rejectSchema = z.strictObject({
  reason: z.string().trim().min(3).max(500),
});
export type Reject = z.infer<typeof rejectSchema>;

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(100)
  .optional();

export const listQuerySchema = z.object({
  status: z
    .enum(['PENDING', 'ACTIVE', 'REJECTED', 'CANCELLED', 'CLOSED'])
    .optional(),
  userId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListQuery = z.infer<typeof listQuerySchema>;
