import { StripeProvider } from '../src/payments/stripe';
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ErrorView, LoadingView } from '../src/components/StateViews';
import { APP_SCHEME } from '../src/config/env';
import { useAuthStore } from '../src/store/auth';
import { useConfigStore } from '../src/store/config';
import { useSettingsStore } from '../src/store/settings';
import { useTheme } from '../src/theme';

/**
 * Without a session (only when even a guest session could not be started, for example the
 * server is down) every screen is replaced by a retry; the index screen picks the start.
 */
function useSessionGuard(): void {
  const router = useRouter();
  const segments = useSegments();
  const navigationState = useRootNavigationState();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);
  const firstSegment: string | undefined = segments[0];

  useEffect(() => {
    if (!navigationState?.key || isLoading || isAuthenticated || firstSegment === undefined) return;
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  }, [navigationState?.key, isLoading, isAuthenticated, firstSegment, router]);
}

function AppStack() {
  const { colors, dark } = useTheme();
  useSessionGuard();
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text, fontWeight: '700' },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
        <Stack.Screen name="camera" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="login" options={{ title: 'Sign in' }} />
        <Stack.Screen name="signup" options={{ title: 'Create account' }} />
        <Stack.Screen name="home" options={{ title: 'SnapPrint Pro' }} />
        <Stack.Screen name="editor" options={{ title: 'Edit photo' }} />
        <Stack.Screen name="calendar" options={{ title: 'Photo calendar' }} />
        <Stack.Screen name="products" options={{ title: 'Choose a product' }} />
        <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
        <Stack.Screen name="addresses" options={{ title: 'Addresses' }} />
        <Stack.Screen name="orders" options={{ title: 'My orders' }} />
        <Stack.Screen name="account" options={{ title: 'Your account' }} />
        <Stack.Screen name="order/[id]" options={{ title: 'Order details' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const settingsLoaded = useSettingsStore((state) => state.loaded);
  const loadSettings = useSettingsStore((state) => state.load);
  const configStatus = useConfigStore((state) => state.status);
  const configError = useConfigStore((state) => state.error);
  const config = useConfigStore((state) => state.config);
  const loadConfig = useConfigStore((state) => state.load);
  const loadUser = useAuthStore((state) => state.loadUser);

  useEffect(() => {
    void loadSettings();
    void loadConfig();
    void loadUser();
  }, [loadSettings, loadConfig, loadUser]);

  if (!settingsLoaded) {
    return null;
  }
  if (configStatus === 'error') {
    return (
      <ErrorView
        message={`Cannot connect to SnapPrint. ${configError ?? ''}`.trim()}
        onRetry={() => void loadConfig()}
      />
    );
  }
  if (configStatus !== 'ready' || !config) {
    return <LoadingView />;
  }

  // The Stripe SDK is only initialised when the server takes real payments.
  if (config.paymentMode === 'stripe' && config.stripePublishableKey) {
    return (
      <StripeProvider publishableKey={config.stripePublishableKey} urlScheme={APP_SCHEME}>
        <AppStack />
      </StripeProvider>
    );
  }
  return <AppStack />;
}
