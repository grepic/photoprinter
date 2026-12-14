import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import type { OrderSummary } from '../types';
import { formatDate, formatMoney } from '../utils/format';
import { AppText } from './AppText';
import { Card } from './Card';
import { StatusBadge } from './StatusBadge';

export function OrderRow({ order, onPress }: { order: OrderSummary; onPress: () => void }) {
  const { colors } = useTheme();
  const previewUrl = order.design?.previewUrl;
  const product = order.productVariant;
  return (
    <Card onPress={onPress} style={styles.row}>
      {previewUrl ? (
        <Image source={{ uri: previewUrl }} style={[styles.thumb, { borderColor: colors.border }]} />
      ) : (
        <View style={[styles.thumb, { backgroundColor: colors.primarySoft, borderColor: colors.border }]} />
      )}
      <View style={styles.info}>
        <AppText variant="label" numberOfLines={1}>
          {product ? `${product.catalogItem.title} · ${product.size}` : 'Order'}
        </AppText>
        <AppText variant="small">
          {formatDate(order.createdAt)} · Qty {order.quantity} · {formatMoney(order.totalCents, order.currency)}
        </AppText>
        <StatusBadge status={order.status} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumb: { width: 56, height: 56, borderRadius: 8, borderWidth: 1 },
  info: { flex: 1, gap: 4 },
});
