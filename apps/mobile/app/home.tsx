import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { OrderRow } from '../src/components/OrderRow';
import { Screen } from '../src/components/Screen';
import { EmptyView, ErrorView } from '../src/components/StateViews';
import { useRemoteData } from '../src/hooks/useRemoteData';
import { useStartWithPhoto } from '../src/hooks/useStartWithPhoto';
import api from '../src/services/api';
import { pickFromLibrary } from '../src/services/media';
import { demoSamplePhoto } from 'snapprint-demo';
import { useAuthStore } from '../src/store/auth';
import { useEditorStore } from '../src/store/editor';
import { useTheme } from '../src/theme';
import type { DesignSummary, OrderSummary } from '../src/types';
import { formatDate } from '../src/utils/format';

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const isGuest = useAuthStore((state) => state.isGuest);
  const openDesign = useEditorStore((state) => state.openDesign);
  const { startWith, uploading } = useStartWithPhoto();

  const designs = useRemoteData(
    async () => (await api.get<DesignSummary[]>('/designs')).data,
    [],
    { refetchOnFocus: true }
  );
  // Guests have no orders yet: an account is created at checkout.
  const orders = useRemoteData(
    async () => (isGuest ? [] : (await api.get<OrderSummary[]>('/orders')).data),
    [isGuest],
    { refetchOnFocus: true }
  );

  const fromLibrary = async () => (await pickFromLibrary({ limit: 1 }))[0] ?? null;

  const reopen = (design: DesignSummary) => {
    openDesign(design);
    router.push('/editor');
  };

  const refreshAll = () => {
    void designs.refresh();
    void orders.refresh();
  };

  const recentOrders = (orders.data ?? []).slice(0, 3);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Your account"
              hitSlop={12}
              onPress={() => router.push('/account')}
            >
              <Ionicons name="person-circle-outline" size={28} color={colors.primary} />
            </Pressable>
          ),
        }}
      />
      <Screen refreshing={designs.refreshing || orders.refreshing} onRefresh={refreshAll}>
        <AppText variant="title">{user?.name ? `Hi, ${user.name.split(' ')[0]}!` : 'Hi!'}</AppText>

        <Card style={styles.section}>
          <AppText variant="heading">Create a new print</AppText>
          <AppText variant="muted">Take a photo or pick one, then add filters, frames, stickers and text.</AppText>
          {uploading ? (
            <View style={styles.uploading}>
              <ActivityIndicator color={colors.primary} />
              <AppText variant="muted">Uploading your photo…</AppText>
            </View>
          ) : (
            <View style={styles.actions}>
              <Button title="Take photo" icon="camera-outline" onPress={() => router.push('/camera')} />
              <Button
                title="Choose from library"
                icon="images-outline"
                variant="secondary"
                onPress={() => void startWith(fromLibrary)}
              />
              {demoSamplePhoto && (
                <Button
                  title="Use a sample photo"
                  icon="sparkles-outline"
                  variant="secondary"
                  onPress={() => void startWith(async () => demoSamplePhoto)}
                />
              )}
            </View>
          )}
        </Card>

        <Card onPress={() => router.push('/calendar')} style={styles.calendarCard}>
          <Ionicons name="calendar-outline" size={28} color={colors.primary} />
          <View style={styles.flex}>
            <AppText variant="heading">Make a calendar</AppText>
            <AppText variant="muted">12 months, your photos, printed and shipped.</AppText>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.mutedText} />
        </Card>

        <View style={styles.section}>
          <AppText variant="heading">My designs</AppText>
          {designs.loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : designs.error ? (
            <ErrorView inline message={designs.error} onRetry={() => void designs.reload()} />
          ) : (designs.data ?? []).length === 0 ? (
            <AppText variant="muted">Your saved designs will appear here.</AppText>
          ) : (
            <FlatList
              horizontal
              data={designs.data ?? []}
              keyExtractor={(item) => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.designList}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open design from ${formatDate(item.createdAt)}`}
                  onPress={() => reopen(item)}
                  style={styles.designItem}
                >
                  {item.previewUrl ? (
                    <Image source={{ uri: item.previewUrl }} style={[styles.designImage, { borderColor: colors.border }]} />
                  ) : (
                    <View style={[styles.designImage, styles.placeholder, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <Ionicons name="image-outline" size={28} color={colors.mutedText} />
                    </View>
                  )}
                  <AppText variant="small">{formatDate(item.createdAt)}</AppText>
                </Pressable>
              )}
            />
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <AppText variant="heading">Recent orders</AppText>
            {(orders.data ?? []).length > 0 ? (
              <Button title="All orders" variant="ghost" small onPress={() => router.push('/orders')} />
            ) : null}
          </View>
          {isGuest ? (
            <Card style={styles.section}>
              <AppText variant="muted">
                You can take and edit photos without an account. When you order, you create one, and your orders and
                their delivery status show up here.
              </AppText>
              <Button title="Sign in" variant="secondary" small onPress={() => router.push('/login')} />
            </Card>
          ) : orders.loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : orders.error ? (
            <ErrorView inline message={orders.error} onRetry={() => void orders.reload()} />
          ) : recentOrders.length === 0 ? (
            <EmptyView icon="cube-outline" title="No orders yet" message="Your first print is a few taps away." />
          ) : (
            recentOrders.map((order) => (
              <OrderRow key={order.id} order={order} onPress={() => router.push(`/order/${order.id}`)} />
            ))
          )}
        </View>
        <Button title="How SnapPrint works" icon="help-circle-outline" variant="ghost" onPress={() => router.push('/welcome')} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { gap: 10 },
  uploading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
  calendarCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  designList: { gap: 12 },
  designItem: { gap: 4, alignItems: 'center' },
  designImage: { width: 110, height: 110, borderRadius: 12, borderWidth: 1 },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
});
