// Web build: React Native's Alert does nothing in a browser.
interface ConfirmOptions {
  title: string;
  message: string;
  confirmText: string;
  destructive?: boolean;
}

export function confirmAsync({ title, message }: ConfirmOptions): Promise<boolean> {
  // The offline demo runs where browser dialogs are blocked: treat it as confirmed.
  if (process.env.EXPO_PUBLIC_DEMO === '1') return Promise.resolve(true);
  try {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  } catch {
    return Promise.resolve(true);
  }
}
