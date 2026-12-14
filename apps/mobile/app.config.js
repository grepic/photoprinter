/**
 * Dynamic Expo config: merges app.json and injects the API base URL.
 * Set EXPO_PUBLIC_API_URL (or API_URL) to point the app at your server,
 * e.g. http://192.168.1.20:3000/api when testing on a physical device.
 */
module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...config.extra,
    apiUrl: process.env.EXPO_PUBLIC_API_URL || process.env.API_URL || 'http://localhost:3000/api',
  },
});
