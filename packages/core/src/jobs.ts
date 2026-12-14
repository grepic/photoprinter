/** BullMQ queue shared by the API (producer) and the worker (consumer). */
export const ORDERS_QUEUE = 'orders';

export const JOBS = {
  /** Render print files and submit a paid order to the print provider. */
  fulfil: 'fulfil-order',
  /** Read one order's status and tracking from the provider. */
  sync: 'sync-order',
  /** Repeatable: sync every order that is still on its way. */
  syncAll: 'sync-all',
} as const;

export interface OrderJobData {
  orderId: string;
}

/** BullMQ job ids may not contain ":"; one fulfilment job per order. */
export const fulfilJobId = (orderId: string) => `fulfil-${orderId}`;
