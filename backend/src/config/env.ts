import { z } from 'zod';

// Ensure .env is loaded for both runtime and test runner (Node 22+)
try {
  process.loadEnvFile();
} catch {
  // .env is optional when variables are provided by the environment
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres:postgres@localhost:5432/cat?schema=public'),
  JWT_ACCESS_SECRET: z.string().min(8).default('dev-access-secret-change-in-production'),
  JWT_REFRESH_SECRET: z.string().min(8).default('dev-refresh-secret-change-in-production'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('CAT Calendar <no-reply@cat.local>'),
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default('mailto:admin@cat.local'),
});

export const env = envSchema.parse(process.env);
