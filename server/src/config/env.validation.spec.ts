import { validateEnv } from './env.validation';

const base = {
  DATABASE_URL: 'postgresql://x',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
};

describe('validateEnv', () => {
  it('runs locally with no accounts: mock payments, mock provider, local files', () => {
    const env = validateEnv(base);
    expect(env).toMatchObject({ PRINT_PROVIDER: 'mock', STORAGE_PROVIDER: 'local', PRINTIFY_SEND_TO_PRODUCTION: false });
    expect(env.STRIPE_SECRET_KEY).toBeUndefined();
  });

  it('treats empty values as unset', () => {
    expect(validateEnv({ ...base, STRIPE_SECRET_KEY: '', PRINTIFY_API_TOKEN: '' }).STRIPE_SECRET_KEY).toBeUndefined();
  });

  it('requires Printify credentials and HTTPS-reachable files for Printify', () => {
    expect(() => validateEnv({ ...base, PRINT_PROVIDER: 'printify' })).toThrow(/PRINTIFY_API_TOKEN/);
    expect(() =>
      validateEnv({ ...base, PRINT_PROVIDER: 'printify', PRINTIFY_API_TOKEN: 't', PRINTIFY_SHOP_ID: '1' }),
    ).toThrow(/HTTPS/);
  });

  it('refuses mock payments and the mock provider in production', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(/STRIPE_SECRET_KEY/);
  });

  it('rejects short JWT secrets', () => {
    expect(() => validateEnv({ ...base, JWT_ACCESS_SECRET: 'short' })).toThrow(/32/);
  });
});
