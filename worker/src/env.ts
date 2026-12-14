import { config } from 'dotenv';
import { z } from 'zod';

// Works when started from worker/ and from the repo root.
config();
config({ path: '../.env' });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(2),
  /** How often orders at the print provider are checked for status and tracking. */
  SYNC_INTERVAL_MINUTES: z.coerce.number().positive().optional(),

  PRINT_PROVIDER: z.enum(['printify', 'mock']).default('mock'),
  PRINTIFY_API_TOKEN: z.string().optional(),
  PRINTIFY_SHOP_ID: z.string().optional(),
  PRINTIFY_SEND_TO_PRODUCTION: z.string().default('false'),
  MOCK_PROVIDER_STEP_SECONDS: z.string().default('60'),

  STORAGE_PROVIDER: z.enum(['local', 's3', 'minio']).default('local'),
  LOCAL_STORAGE_DIR: z.string().optional(),
  PUBLIC_API_URL: z.string().default('http://localhost:3000'),
  FILE_URL_SECRET: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  AWS_REGION: z.string().optional(),
  AWS_S3_BUCKET: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_PUBLIC_ENDPOINT: z.string().optional(),
});

export type WorkerEnv = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): WorkerEnv {
  const clean = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''));
  const result = schema.safeParse(clean);
  if (!result.success) {
    throw new Error(
      'Invalid worker environment:\n' + result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n'),
    );
  }
  return result.data;
}
