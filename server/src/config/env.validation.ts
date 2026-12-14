import { z } from 'zod';

const bool = (def: boolean) =>
  z
    .enum(['true', 'false', '1', '0', ''])
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : v === 'true' || v === '1'));

const optional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

    API_PORT: z.coerce.number().int().positive().default(3000),
    /** URL of this API as seen by phones and by Printify (used in file links). */
    PUBLIC_API_URL: z.string().url().default('http://localhost:3000'),
    /** Comma separated origins allowed by CORS (the admin panel). Empty = no browser origins. */
    CORS_ORIGINS: z.string().default(''),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    REDIS_URL: z.string().min(1).default('redis://localhost:6379'),

    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
    JWT_ACCESS_EXPIRY: z.string().default('15m'),
    JWT_REFRESH_EXPIRY: z.string().default('30d'),

    // Payments. Without a secret key the API runs in "mock" payment mode (not allowed in production).
    STRIPE_SECRET_KEY: optional(z.string().startsWith('sk_', 'Invalid Stripe secret key format')),
    STRIPE_PUBLISHABLE_KEY: optional(z.string().startsWith('pk_', 'Invalid Stripe publishable key format')),
    STRIPE_WEBHOOK_SECRET: optional(z.string().startsWith('whsec_', 'Invalid Stripe webhook secret format')),
    CURRENCY: z
      .string()
      .length(3)
      .transform((c) => c.toLowerCase())
      .default('usd'),
    /** Sales tax added on top of subtotal + shipping, in percent. 0 = no tax line. */
    TAX_RATE_PERCENT: z.coerce.number().min(0).max(30).default(0),

    // Print provider
    PRINT_PROVIDER: z.enum(['printify', 'mock']).default('mock'),
    PRINTIFY_API_TOKEN: optional(z.string().min(1)),
    PRINTIFY_SHOP_ID: optional(z.string().min(1)),
    PRINTIFY_WEBHOOK_SECRET: optional(z.string().min(16)),
    /** false = orders wait in Printify ("On hold") until you approve them there. */
    PRINTIFY_SEND_TO_PRODUCTION: bool(false),
    MOCK_PROVIDER_STEP_SECONDS: z.coerce.number().int().positive().default(60),

    // Storage
    STORAGE_PROVIDER: z.enum(['local', 's3', 'minio']).default('local'),
    LOCAL_STORAGE_DIR: optional(z.string()),
    FILE_URL_SECRET: optional(z.string().min(32)),
    AWS_ACCESS_KEY_ID: optional(z.string()),
    AWS_SECRET_ACCESS_KEY: optional(z.string()),
    AWS_REGION: z.string().default('us-east-1'),
    AWS_S3_BUCKET: z.string().default('snapprint'),
    S3_ENDPOINT: optional(z.string().url()),
    S3_PUBLIC_ENDPOINT: optional(z.string().url()),
  })
  .superRefine((env, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });

    if (env.PRINT_PROVIDER === 'printify') {
      if (!env.PRINTIFY_API_TOKEN) issue('PRINTIFY_API_TOKEN', 'required when PRINT_PROVIDER=printify');
      if (!env.PRINTIFY_SHOP_ID) issue('PRINTIFY_SHOP_ID', 'required when PRINT_PROVIDER=printify');
      if (env.STORAGE_PROVIDER === 'local' && !env.PUBLIC_API_URL.startsWith('https://')) {
        issue('STORAGE_PROVIDER', 'Printify downloads print files over HTTPS: use s3 storage or an https PUBLIC_API_URL');
      }
    }
    if (env.STORAGE_PROVIDER !== 'local' && (!env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY)) {
      issue('AWS_ACCESS_KEY_ID', 'AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are required for s3/minio storage');
    }
    if (env.STRIPE_SECRET_KEY && !env.STRIPE_PUBLISHABLE_KEY) {
      issue('STRIPE_PUBLISHABLE_KEY', 'required together with STRIPE_SECRET_KEY (the app needs it)');
    }
    if (env.STRIPE_SECRET_KEY && !env.STRIPE_WEBHOOK_SECRET && env.NODE_ENV !== 'development') {
      issue('STRIPE_WEBHOOK_SECRET', 'required: paid orders are confirmed by the Stripe webhook');
    }
    if (env.NODE_ENV === 'production') {
      if (!env.STRIPE_SECRET_KEY) issue('STRIPE_SECRET_KEY', 'mock payments are not allowed in production');
      if (env.PRINT_PROVIDER === 'mock') issue('PRINT_PROVIDER', 'the mock print provider is not allowed in production');
      if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
        issue('JWT_REFRESH_SECRET', 'must differ from JWT_ACCESS_SECRET');
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}\nSee .env.example.`);
  }
  return result.data;
}

export const paymentModeOf = (env: Pick<Env, 'STRIPE_SECRET_KEY'>) => (env.STRIPE_SECRET_KEY ? 'stripe' : 'mock') as
  | 'stripe'
  | 'mock';
