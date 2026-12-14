import { randomBytes } from 'node:crypto';
import { z } from 'zod';

// Reads .env (if any) into process.env before anything else needs it.
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on the real environment.
}

const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DB_PATH: z.string().min(1).default('data/click.sqlite'),
  JWT_SECRET: z.string().optional(),
  JWT_TTL: z
    .string()
    .regex(/^\d+(ms|s|m|h|d|w)$/, 'JWT_TTL like 15m, 1h, 7d')
    .default('1h')
    .transform((s) => s as `${number}${'ms' | 's' | 'm' | 'h' | 'd' | 'w'}`),
  APP_TZ: z.string().default('Asia/Tashkent'),
  ADMIN_PHONE: z.string().default('+998900000000'),
  ADMIN_PASSWORD: z.string().optional(),
  /** Max share of monthly income all loan payments may take (debt-to-income), percent. */
  MAX_DTI_PERCENT: z.coerce.number().min(1).max(100).default(50),
  /** Max open loans (pending + active) per client. */
  MAX_OPEN_LOANS: z.coerce.number().int().min(1).default(3),
});

const parsed = schema.parse(process.env);

if (!parsed.JWT_SECRET) {
  if (parsed.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET is required in production (at least 32 bytes).',
    );
  }
  parsed.JWT_SECRET = randomBytes(32).toString('base64');
  console.warn(
    '[env] JWT_SECRET is not set: using a random one, tokens die on restart.',
  );
}

export const env = parsed as typeof parsed & { JWT_SECRET: string };
