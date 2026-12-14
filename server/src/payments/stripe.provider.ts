import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import type { Env } from '../config/env.validation';

export const STRIPE = Symbol('STRIPE');

/** Stripe client, or null in mock payment mode (no STRIPE_SECRET_KEY). */
export const stripeProvider = {
  provide: STRIPE,
  inject: [ConfigService],
  useFactory: (config: ConfigService<Env, true>): Stripe | null => {
    const key = config.get('STRIPE_SECRET_KEY', { infer: true });
    // No apiVersion: the SDK pins the API version it was built for.
    return key ? new Stripe(key, { maxNetworkRetries: 2, appInfo: { name: 'SnapPrint Pro' } }) : null;
  },
};
