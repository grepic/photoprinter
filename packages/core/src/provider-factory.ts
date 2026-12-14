import { MockPrintProvider } from './mock-provider';
import { PrintifyProvider } from './printify';

export type AnyPrintProvider = PrintifyProvider | MockPrintProvider;

export interface ProviderEnv {
  PRINT_PROVIDER?: string;
  PRINTIFY_API_TOKEN?: string;
  PRINTIFY_SHOP_ID?: string;
  PRINTIFY_SEND_TO_PRODUCTION?: string;
  MOCK_PROVIDER_STEP_SECONDS?: string;
}

export function createPrintProvider(env: ProviderEnv): AnyPrintProvider {
  const kind = (env.PRINT_PROVIDER || 'mock').toLowerCase();
  if (kind === 'printify') {
    if (!env.PRINTIFY_API_TOKEN || !env.PRINTIFY_SHOP_ID) {
      throw new Error('PRINT_PROVIDER=printify needs PRINTIFY_API_TOKEN and PRINTIFY_SHOP_ID');
    }
    return new PrintifyProvider({
      apiToken: env.PRINTIFY_API_TOKEN,
      shopId: env.PRINTIFY_SHOP_ID,
      sendToProduction: env.PRINTIFY_SEND_TO_PRODUCTION === 'true', // default: orders wait "On hold" for approval
    });
  }
  return new MockPrintProvider(Number(env.MOCK_PROVIDER_STEP_SECONDS) || 60);
}
