// Empty in normal builds; metro.config.js maps 'snapprint-demo' to adapter.ts when EXPO_PUBLIC_DEMO=1.
export const demoAdapter = undefined;
export async function demoUpload(_uri: string): Promise<never> {
  throw new Error('Not a demo build');
}
export const demoSamplePhoto: { uri: string; mimeType: string } | null = null;
export const demoSamplePhotos: { uri: string; mimeType: string }[] = [];
