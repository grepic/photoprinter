import type { PrismaClient } from '@prisma/client';
import type { Queue } from 'bullmq';
import type { AnyPrintProvider, OrderJobData, Storage } from '@snapprint/core';

/** Everything the jobs need; passed in so tests can use fakes. */
export interface Deps {
  prisma: PrismaClient;
  storage: Storage;
  provider: AnyPrintProvider;
  queue: Pick<Queue<OrderJobData>, 'add'>;
  log: (message: string) => void;
}

/** A failure that retrying will not fix (bad data, missing photo, provider said no). */
export class PermanentError extends Error {}

export async function addEvent(deps: Deps, orderId: string, type: string, payload: Record<string, unknown> = {}) {
  await deps.prisma.orderEvent.create({ data: { orderId, type, payloadJson: JSON.stringify(payload) } });
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
