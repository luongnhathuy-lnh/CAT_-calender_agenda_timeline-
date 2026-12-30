import { z } from 'zod';

// Ensure .env is loaded for both runtime and test runner (Node 22+)
try {
  process.loadEnvFile();
} catch {
  // .env is optional when variables are provided by the environment
}

const DEFAULT_ACCESS_SECRET = 'dev-access-secret-change-in-production';
const DEFAULT_REFRESH_SECRET = 'dev-refresh-secret-change-in-production';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    APP_URL: z.string().optional(),
    DATABASE_URL: z
      .string()
      .default('postgresql://postgres:postgres@localhost:5432/cat?schema=public'),
    JWT_ACCESS_SECRET: z.string().min(8).default(DEFAULT_ACCESS_SECRET),
    JWT_REFRESH_SECRET: z.string().min(8).default(DEFAULT_REFRESH_SECRET),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM: z.string().default('CAT Calendar <no-reply@cat.local>'),
    VAPID_PUBLIC_KEY: z.string().optional(),
    VAPID_PRIVATE_KEY: z.string().optional(),
    VAPID_SUBJECT: z.string().default('mailto:admin@cat.local'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (data.JWT_ACCESS_SECRET === DEFAULT_ACCESS_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'JWT_ACCESS_SECRET must be changed in production',
        });
      }
      if (data.JWT_REFRESH_SECRET === DEFAULT_REFRESH_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT_REFRESH_SECRET must be changed in production',
        });
      }
    }
  });

export function validateEnv(raw: NodeJS.ProcessEnv) {
  return envSchema.parse(raw);
}

export const env = validateEnv(process.env);
export const appBaseUrl = env.APP_URL || env.CORS_ORIGIN;
