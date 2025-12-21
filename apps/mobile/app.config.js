export default {
  expo: {
    extra: {
      apiUrl: process.env.API_URL || 'http://localhost:3000/api',
      stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || 'pk_test_your_key',
    },
  },
};
