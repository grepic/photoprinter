import { ORDER_STATUS_LABELS, type OrderStatus } from '@snapprint/shared';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme, type ThemeColors } from '../theme';
import { humanize } from '../utils/format';

function statusColor(status: OrderStatus, colors: ThemeColors): string {
  switch (status) {
    case 'delivered':
    case 'shipped':
      return colors.success;
    case 'payment_failed':
    case 'cancelled':
    case 'refunded':
    case 'fulfillment_failed':
      return colors.danger;
    case 'pending_payment':
    case 'payment_processing':
      return colors.warning;
    default:
      return colors.primary;
  }
}

function statusLabel(status: OrderStatus): string {
  return ORDER_STATUS_LABELS[status] ?? humanize(status);
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { colors } = useTheme();
  const color = statusColor(status, colors);
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color }]}>{statusLabel(status)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 12, fontWeight: '700' },
});
