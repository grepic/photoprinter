import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { OrderRow } from '../src/components/OrderRow';
import { Screen } from '../src/components/Screen';
import { EmptyView, ErrorView } from '../src/components/StateViews';
import { useRemoteData } from '../src/hooks/useRemoteData';
import api from '../src/services/api';
import { useAuthStore } from '../src/store/auth';
import { useEditorStore } from '../src/store/editor';
import { useTheme } from '../src/theme';
import type { DesignSummary, OrderSummary } from '../src/types';
import { formatDate } from '../src/utils/format';

const FINISHED = new Set(['delivered', 'cancelled', 'refunded']);

/**
 * The account: who you are, the orders you sent with where each one is now, and your saved
 * designs. Guests see their designs and an invitation to create the account.
 */
export default function AccountScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const isGuest = useAuthStore((state) => state.isGuest);
  const openDesign = useEditorStore((state) => state.openDesign);

  const designs = useRemoteData(async () => (await api.get<DesignSummary[]>('/designs')).data, [isGuest], {
    refetchOnFocus: true,
  });
  const orders = useRemoteData(
    async () => (isGuest ? [] : (await api.get<OrderSummary[]>('/orders')).data),
    [isGuest],
    { refetchOnFocus: true }
  );

  const all = orders.data ?? [];
  const current = all.filter((o) => !FINISHED.has(o.status));
  const past = all.filter((o) => FINISHED.has(o.status));

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={12} onPress={() => router.push('/settings')}>
              <Ionicons name="settings-outline" size={24} color={colors.primary} />
            </Pressable>
          ),
        }}
      />
      <Screen
        refreshing={designs.refreshing || orders.refreshing}
        onRefresh={() => {
          void designs.refresh();
          void orders.refresh();
        }}
      >
        <Card style={styles.profile}>
          <Ionicons name="person-circle" size={52} color={colors.primary} />
          <View style={styles.flex}>
            <AppText variant="heading">{isGuest ? 'No account yet' : user?.name || 'Your account'}</AppText>
            <AppText variant="muted">
              {isGuest ? 'Your photos are kept on this phone until you order.' : user?.email ?? ''}
            </AppText>
          </View>
        </Card>

        {isGuest ? (
          <Card style={styles.section}>
            <AppText variant="heading">Ready to order?</AppText>
            <AppText variant="muted">
              Create an account when you send your first print. We need it for payment and delivery, and it keeps the
              history of everything you ordered.
            </AppText>
            <Button title="Create an account" icon="person-add-outline" onPress={() => router.push('/signup')} />
            <Button title="I already have an account" variant="ghost" onPress={() => router.push('/login')} />
          </Card>
        ) : (
          <>
            <View style={styles.section}>
              <AppText variant="heading">On the way</AppText>
              {orders.loading ? (
                <ActivityIndicator color={colors.primary} />
              ) : orders.error ? (
                <ErrorView inline message={orders.error} onRetry={() => void orders.reload()} />
              ) : current.length === 0 ? (
                <AppText variant="muted">Nothing on the way right now.</AppText>
              ) : (
                current.map((order) => (
                  <OrderRow key={order.id} order={order} onPress={() => router.push(`/order/${order.id}`)} />
                ))
              )}
            </View>

            <View style={styles.section}>
              <AppText variant="heading">Sent to you before</AppText>
              {!orders.loading && past.length === 0 ? (
                <AppText variant="muted">Delivered orders will be listed here.</AppText>
              ) : (
                past.map((order) => (
                  <OrderRow key={order.id} order={order} onPress={() => router.push(`/order/${order.id}`)} />
                ))
              )}
            </View>
          </>
        )}

        <View style={styles.section}>
          <AppText variant="heading">Saved designs</AppText>
          {designs.loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : designs.error ? (
            <ErrorView inline message={designs.error} onRetry={() => void designs.reload()} />
          ) : (designs.data ?? []).length === 0 ? (
            <EmptyView
              icon="camera-outline"
              title="No designs yet"
              message="Take a photo and edit it; it is saved here."
              actionTitle="Open the camera"
              onAction={() => router.push('/camera')}
            />
          ) : (
            <View style={styles.grid}>
              {(designs.data ?? []).map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Open design from ${formatDate(item.createdAt)}`}
                  onPress={() => {
                    openDesign(item);
                    router.push('/editor');
                  }}
                  style={styles.designItem}
                >
                  {item.previewUrl ? (
                    <Image source={{ uri: item.previewUrl }} style={[styles.designImage, { borderColor: colors.border }]} />
                  ) : (
                    <View style={[styles.designImage, { backgroundColor: colors.card, borderColor: colors.border }]} />
                  )}
                  <AppText variant="small">{formatDate(item.createdAt)}</AppText>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  section: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  designItem: { gap: 4, alignItems: 'center' },
  designImage: { width: 100, height: 100, borderRadius: 12, borderWidth: 1 },
});
