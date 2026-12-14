import { z } from 'zod';

const base = z.strictObject({
  name: z.string().trim().min(2).max(120),
  annualRate: z.number().min(0).max(200),
  minAmount: z.number().positive(),
  maxAmount: z.number().positive().max(1e12),
  minTermMonths: z.number().int().min(1).max(360),
  maxTermMonths: z.number().int().min(1).max(360),
  penaltyRatePerDay: z.number().min(0).max(5),
  active: z.boolean(),
});

// Defaults only on create: on PATCH a missing field must stay as it is.
export const createProductSchema = base
  .extend({
    penaltyRatePerDay: base.shape.penaltyRatePerDay.default(0.1),
    active: base.shape.active.default(true),
  })
  .refine((p) => p.minAmount <= p.maxAmount, {
    message: 'minAmount > maxAmount',
    path: ['minAmount'],
  })
  .refine((p) => p.minTermMonths <= p.maxTermMonths, {
    message: 'minTermMonths > maxTermMonths',
    path: ['minTermMonths'],
  });
export type CreateProduct = z.infer<typeof createProductSchema>;

export const updateProductSchema = base.partial();
export type UpdateProduct = z.infer<typeof updateProductSchema>;

export const idSchema = z.coerce.number().int().positive();

export const calculatorQuerySchema = z.object({
  productId: z.coerce.number().int().positive(),
  amount: z.coerce.number().positive(),
  termMonths: z.coerce.number().int().positive(),
});
export type CalculatorQuery = z.infer<typeof calculatorQuerySchema>;
