import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    username: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_]{3,30}$/, 'Username must be 3-30 alphanumeric or underscore characters'),
    email: z.string().trim().email().max(120),
    avatarUrl: z.string().trim().url().max(500),
    language: z.enum(['uz', 'ru', 'en']),
    birthDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'birthDate must be in YYYY-MM-DD format'),
  })
  .partial();

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;

export const submitKycSchema = z.object({
  passportSeries: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Passport series must be 2 uppercase letters'),
  passportNumber: z
    .string()
    .trim()
    .regex(/^\d{7}$/, 'Passport number must be 7 digits'),
  pinfl: z
    .string()
    .trim()
    .regex(/^\d{14}$/, 'PINFL must be 14 digits'),
});

export type SubmitKycDto = z.infer<typeof submitKycSchema>;

export const addCardSchema = z.object({
  cardNumber: z
    .string()
    .transform((val) => val.replace(/[\s-]+/g, ''))
    .pipe(z.string().regex(/^\d{16}$/, 'Card number must be 16 digits')),
  expiry: z
    .string()
    .trim()
    .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Expiry must be in MM/YY format'),
  holderName: z.string().trim().min(2).max(60),
  label: z.string().trim().min(1).max(40).optional(),
});

export type AddCardDto = z.infer<typeof addCardSchema>;

export const updateSettingsSchema = z
  .object({
    notificationsEnabled: z.boolean(),
    smsNotifications: z.boolean(),
    biometricEnabled: z.boolean(),
    twoFactorEnabled: z.boolean(),
    hideBalances: z.boolean(),
    theme: z.enum(['light', 'dark', 'system']),
  })
  .partial();

export type UpdateSettingsDto = z.infer<typeof updateSettingsSchema>;

export const changePinSchema = z.object({
  currentPin: z
    .string()
    .trim()
    .regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits')
    .optional(),
  newPin: z
    .string()
    .trim()
    .regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits'),
});

export type ChangePinDto = z.infer<typeof changePinSchema>;

export const idParamSchema = z.string().trim().min(1).max(64);
