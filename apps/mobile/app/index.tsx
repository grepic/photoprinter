import { Redirect } from 'expo-router';
import { ErrorView, LoadingView } from '../src/components/StateViews';
import { useAuthStore } from '../src/store/auth';
import { useSettingsStore } from '../src/store/settings';

/**
 * Start screen: the short tour on first launch, then straight to the camera (or the home
 * screen when the camera start is turned off). No account is needed until checkout.
 */
export default function Index() {
  const isLoading = useAuthStore((state) => state.isLoading);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const startError = useAuthStore((state) => state.startError);
  const loadUser = useAuthStore((state) => state.loadUser);
  const onboardingSeen = useSettingsStore((state) => state.onboardingSeen);
  const openCameraOnStart = useSettingsStore((state) => state.openCameraOnStart);

  if (!isAuthenticated && startError && !isLoading) {
    return <ErrorView message={`Cannot connect to SnapPrint. ${startError}`} onRetry={() => void loadUser()} />;
  }
  if (isLoading || !isAuthenticated) {
    return <LoadingView />;
  }
  if (!onboardingSeen) return <Redirect href="/welcome" />;
  return <Redirect href={openCameraOnStart ? '/camera' : '/home'} />;
}
