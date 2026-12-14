import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/**
 * Object storage used by the API and the worker.
 *
 * - "s3" / "minio": any S3-compatible bucket (AWS S3, MinIO, Cloudflare R2, ...).
 * - "local": files on disk, served by the API through HMAC-signed URLs. Meant for
 *   local development and tests only: a print provider cannot download from it.
 */
export interface Storage {
  readonly kind: 'local' | 's3';
  put(key: string, body: Buffer, contentType: string, metadata?: Record<string, string>): Promise<string>;
  get(key: string): Promise<Buffer>;
  exists(key: string): Promise<boolean>;
  delete(key: string): Promise<void>;
  /** Time-limited download URL that a phone (or Printify) can open. */
  signedGetUrl(key: string, expiresInSeconds?: number): Promise<string>;
}

export function newKey(prefix: string, ext = 'jpg'): string {
  return `${prefix.replace(/\/+$/, '')}/${randomUUID()}.${ext}`;
}

export interface StorageEnv {
  STORAGE_PROVIDER?: string;
  AWS_ACCESS_KEY_ID?: string;
  AWS_SECRET_ACCESS_KEY?: string;
  AWS_REGION?: string;
  AWS_S3_BUCKET?: string;
  S3_ENDPOINT?: string;
  /** Endpoint used for signed URLs handed to phones / Printify (e.g. https://files.example.com). */
  S3_PUBLIC_ENDPOINT?: string;
  LOCAL_STORAGE_DIR?: string;
  /** Base URL of the API as seen from the phone, e.g. http://192.168.1.10:3000 */
  PUBLIC_API_URL?: string;
  FILE_URL_SECRET?: string;
  JWT_ACCESS_SECRET?: string;
}

/** Secret used to sign local file URLs (the API verifies them with the same value). */
export function fileUrlSecret(env: Pick<StorageEnv, 'FILE_URL_SECRET' | 'JWT_ACCESS_SECRET'>): string {
  return env.FILE_URL_SECRET || env.JWT_ACCESS_SECRET || 'dev-only-file-url-secret-change-me';
}

/**
 * Default folder for local files: `.storage` at the repository root, so the API and the
 * worker (started from different folders) share it. This file runs from packages/core/src or dist.
 */
const DEFAULT_LOCAL_DIR = path.resolve(__dirname, '../../../.storage');

export function createStorage(env: StorageEnv): Storage {
  const provider = (env.STORAGE_PROVIDER || 'local').toLowerCase();
  if (provider === 'local') {
    return new LocalStorage(
      env.LOCAL_STORAGE_DIR || DEFAULT_LOCAL_DIR,
      (env.PUBLIC_API_URL || 'http://localhost:3000').replace(/\/+$/, ''),
      fileUrlSecret(env),
    );
  }
  if (!env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY) {
    throw new Error('AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are required for S3/MinIO storage');
  }
  return new S3Storage({
    bucket: env.AWS_S3_BUCKET || 'snapprint',
    region: env.AWS_REGION || 'us-east-1',
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    endpoint: env.S3_ENDPOINT,
    publicEndpoint: env.S3_PUBLIC_ENDPOINT,
  });
}

export class S3Storage implements Storage {
  readonly kind = 's3' as const;
  private client: S3Client;
  private publicClient: S3Client;

  constructor(
    private opts: {
      bucket: string;
      region: string;
      accessKeyId: string;
      secretAccessKey: string;
      endpoint?: string;
      publicEndpoint?: string;
    },
  ) {
    const base = {
      region: opts.region,
      credentials: { accessKeyId: opts.accessKeyId, secretAccessKey: opts.secretAccessKey },
    };
    this.client = new S3Client({
      ...base,
      ...(opts.endpoint ? { endpoint: opts.endpoint, forcePathStyle: true } : {}),
    });
    const pub = opts.publicEndpoint || opts.endpoint;
    this.publicClient = new S3Client({
      ...base,
      ...(pub ? { endpoint: pub, forcePathStyle: true } : {}),
    });
  }

  async put(key: string, body: Buffer, contentType: string, metadata?: Record<string, string>) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.opts.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        Metadata: metadata,
      }),
    );
    return key;
  }

  async get(key: string): Promise<Buffer> {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.opts.bucket, Key: key }));
    if (!res.Body) throw new Error(`Object ${key} is empty`);
    const bytes = await (res.Body as any).transformToByteArray();
    return Buffer.from(bytes);
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.client.send(new HeadObjectCommand({ Bucket: this.opts.bucket, Key: key }));
      return true;
    } catch {
      return false;
    }
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.opts.bucket, Key: key }));
  }

  async signedGetUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    // AWS SigV4 presigned URLs are valid for at most 7 days.
    const expiresIn = Math.min(expiresInSeconds, 7 * 24 * 3600);
    return getSignedUrl(this.publicClient, new GetObjectCommand({ Bucket: this.opts.bucket, Key: key }), {
      expiresIn,
    });
  }
}

export class LocalStorage implements Storage {
  readonly kind = 'local' as const;

  constructor(
    private dir: string,
    private publicApiUrl: string,
    private secret: string,
  ) {}

  private pathFor(key: string): string {
    const safe = normaliseKey(key);
    return path.join(this.dir, safe);
  }

  async put(key: string, body: Buffer) {
    const p = this.pathFor(key);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, body);
    return key;
  }

  async get(key: string): Promise<Buffer> {
    return fs.readFile(this.pathFor(key));
  }

  async exists(key: string): Promise<boolean> {
    try {
      await fs.access(this.pathFor(key));
      return true;
    } catch {
      return false;
    }
  }

  async delete(key: string): Promise<void> {
    await fs.rm(this.pathFor(key), { force: true });
  }

  async signedGetUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const sig = signFileUrl(this.secret, key, exp);
    return `${this.publicApiUrl}/api/files?key=${encodeURIComponent(key)}&exp=${exp}&sig=${sig}`;
  }
}

/** Rejects path traversal and absolute keys. */
export function normaliseKey(key: string): string {
  if (!key || key.length > 300) throw new Error('Invalid key');
  const norm = path.posix.normalize(key);
  if (norm.startsWith('/') || norm.startsWith('..') || norm.includes('\0') || norm !== key) {
    throw new Error('Invalid key');
  }
  return norm;
}

export function signFileUrl(secret: string, key: string, exp: number): string {
  return createHmac('sha256', secret).update(`${key}\n${exp}`).digest('hex');
}

export function verifyFileUrl(secret: string, key: string, exp: number, sig: string): boolean {
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = Buffer.from(signFileUrl(secret, key, exp), 'hex');
  let given: Buffer;
  try {
    given = Buffer.from(sig, 'hex');
  } catch {
    return false;
  }
  return given.length === expected.length && timingSafeEqual(given, expected);
}
