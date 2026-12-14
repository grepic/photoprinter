import { FINAL_ORDER_STATUSES, type OrderStatus } from '@snapprint/shared';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Alert, Image, Linking, StyleSheet, View } from 'react-native';
import { AddressLines } from '../../src/components/AddressLines';
import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { OrderTimeline } from '../../src/components/OrderTimeline';
import { Screen } from '../../src/components/Screen';
import { StatusBadge } from '../../src/components/StatusBadge';
import { ErrorView, LoadingView } from '../../src/components/StateViews';
import { SummaryRow } from '../../src/components/SummaryRow';
import { useRemoteData } from '../../src/hooks/useRemoteData';
import api from '../../src/services/api';
import type { OrderDetail } from '../../src/types';
import { firstParam, formatDate, formatMoney } from '../../src/utils/format';

const POLL_INTERVAL_MS = 30000;
const FINAL_STATUSES: readonly OrderStatus[] = FINAL_ORDER_STATUSES;

export default function OrderDetailScreen() {
  const params = useLocalSearchParams();
  const id = firstParam(params.id);
  const order = useRemoteData(async () => {
    if (!id) throw new Error('Order not found.');
    return (await api.get<OrderDetail>(`/orders/${id}`)).data;
  }, [id]);

  const status = order.data?.status;
  const { reload } = order;

  // Poll while the order can still change and the screen is visible.
  useFocusEffect(
    useCallback(() => {
      if (!status || FINAL_STATUSES.includes(status)) return undefined;
      const timer = setInterval(() => void reload(), POLL_INTERVAL_MS);
      return () => clearInterval(timer);
    }, [status, reload])
  );

  if (order.loading) {
    return <LoadingView />;
  }
  if (!order.data) {
    return <ErrorView message={order.error ?? 'Order not found.'} onRetry={() => void reload()} />;
  }

  const data = order.data;
  const product = data.productVariant;
  const previewUrl = data.design?.previewUrl;

  const openTracking = async () => {
    if (!data.trackingUrl) return;
    try {
      await Linking.openURL(data.trackingUrl);
    } catch {
      Alert.alert('Cannot open the tracking page', data.trackingUrl);
    }
  };

  return (
    <Screen refreshing={order.refreshing} onRefresh={() => void order.refresh()}>
      {previewUrl ? <Image source={{ uri: previewUrl }} style={styles.preview} resizeMode="contain" /> : null}

      <Card style={styles.section}>
        <View style={styles.titleRow}>
          <View style={styles.flex}>
            <AppText variant="heading">{product.catalogItem.title}</AppText>
            <AppText variant="muted">
              {product.size} · Qty {data.quantity}
            </AppText>
          </View>
          <StatusBadge status={data.status} />
        </View>
        <AppText variant="small">
          Ordered {formatDate(data.createdAt, true)} · #{data.id.slice(-8).toUpperCase()}
        </AppText>
        {order.error ? (
          <AppText variant="small" tone="danger">
            Could not refresh: {order.error}
          </AppText>
        ) : null}
      </Card>

      {data.trackingNumber || data.trackingUrl ? (
        <Card style={styles.section}>
          <AppText variant="heading">Tracking</AppText>
          {data.trackingCarrier ? <SummaryRow label="Carrier" value={data.trackingCarrier} /> : null}
          {data.trackingNumber ? <SummaryRow label="Tracking number" value={data.trackingNumber} /> : null}
          {data.trackingUrl ? (
            <Button title="Track package" icon="navigate-outline" onPress={() => void openTracking()} />
          ) : null}
        </Card>
      ) : null}

      <Card style={styles.section}>
        <AppText variant="heading">Summary</AppText>
        <SummaryRow label="Subtotal" value={formatMoney(data.subtotalCents, data.currency)} />
        <SummaryRow label="Shipping" value={formatMoney(data.shippingCents, data.currency)} />
        <SummaryRow label="Tax" value={formatMoney(data.taxCents, data.currency)} />
        <SummaryRow label="Total" value={formatMoney(data.totalCents, data.currency)} total />
      </Card>

      <Card style={styles.section}>
        <AppText variant="heading">Shipping address</AppText>
        <AddressLines address={data.shippingSnapshot} />
      </Card>

      <Card style={styles.section}>
        <AppText variant="heading">Status history</AppText>
        <OrderTimeline events={data.events} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  preview: { width: '100%', height: 260, borderRadius: 14, backgroundColor: '#111827' },
  section: { gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
});
