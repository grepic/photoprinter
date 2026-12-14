/**
 * Dynamic Expo config: merges app.json and injects the API base URL.
 * Set EXPO_PUBLIC_API_URL (or API_URL) to point the app at your server,
 * e.g. http://192.168.1.20:3000/api when testing on a physical device.
 * EXPO_PUBLIC_DEMO=1 builds the offline browser demo (one bundle, no server).
 */
module.exports = ({ config }) => {
  const demo = process.env.EXPO_PUBLIC_DEMO === '1';
  return {
    ...config,
    ...(demo
      ? {
          web: { ...config.web, output: 'single' },
          plugins: config.plugins.map((p) => (p === 'expo-router' ? ['expo-router', { asyncRoutes: false }] : p)),
        }
      : {}),
    extra: {
      ...config.extra,
      apiUrl: process.env.EXPO_PUBLIC_API_URL || process.env.API_URL || 'http://localhost:3000/api',
    },
  };
};
