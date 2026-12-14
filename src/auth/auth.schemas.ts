import { z } from 'zod';

/** Uzbek mobile numbers: +998 and 9 digits. Spaces, dashes and brackets are stripped. */
export const phoneSchema = z
  .string()
  .transform((s) => s.replace(/[\s\-()]/g, ''))
  .pipe(
    z
      .string()
      .regex(
        /^\+998\d{9}$/,
        "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak",
      ),
  );

export const registerSchema = z.strictObject({
  phone: phoneSchema,
  fullName: z.string().trim().min(3).max(120),
  password: z.string().min(8).max(128),
  monthlyIncome: z.number().nonnegative().max(1e12),
});
export type Register = z.infer<typeof registerSchema>;

export const loginSchema = z.strictObject({
  phone: phoneSchema,
  password: z.string().min(1).max(128),
});
export type Login = z.infer<typeof loginSchema>;
