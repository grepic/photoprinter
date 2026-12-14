import { Redirect } from 'expo-router';
import { LoadingView } from '../src/components/StateViews';
import { useAuthStore } from '../src/store/auth';

export default function Index() {
  const isLoading = useAuthStore((state) => state.isLoading);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  if (isLoading) {
    return <LoadingView />;
  }
  return <Redirect href={isAuthenticated ? '/home' : '/login'} />;
}
