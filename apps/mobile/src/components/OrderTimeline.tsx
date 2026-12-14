import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import type { OrderEventItem } from '../types';
import { formatDate, humanize } from '../utils/format';
import { AppText } from './AppText';

const EVENT_LABELS: Record<string, string> = {
  created: 'Order created',
  payment_initiated: 'Payment started',
  payment_succeeded: 'Payment received',
  payment_failed: 'Payment failed',
  submitted_to_provider: 'Sent to the print lab',
  provider_accepted: 'Accepted by the print lab',
  in_production: 'In production',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
  note_added: 'Note',
};

/** A short human-readable detail from an event payload, if it has one. */
function eventDetail(payload: Record<string, unknown> | null): string | null {
  if (!payload) return null;
  for (const key of ['message', 'note', 'reason', 'error']) {
    const value = payload[key];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
}

/** Order events, newest first. */
export function OrderTimeline({ events }: { events: OrderEventItem[] }) {
  const { colors } = useTheme();
  if (events.length === 0) {
    return <AppText variant="muted">No updates yet.</AppText>;
  }
  return (
    <View>
      {events.map((event, index) => {
        const detail = eventDetail(event.payload);
        const isLast = index === events.length - 1;
        return (
          <View key={event.id} style={styles.item}>
            <View style={styles.rail}>
              <View style={[styles.dot, { backgroundColor: index === 0 ? colors.primary : colors.border }]} />
              {!isLast ? <View style={[styles.line, { backgroundColor: colors.border }]} /> : null}
            </View>
            <View style={styles.content}>
              <AppText variant="label">{EVENT_LABELS[event.type] ?? humanize(event.type)}</AppText>
              {detail ? <AppText variant="muted">{detail}</AppText> : null}
              <AppText variant="small">{formatDate(event.createdAt, true)}</AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', width: 14 },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 4 },
  line: { width: 2, flex: 1, marginVertical: 2 },
  content: { flex: 1, paddingBottom: 16, gap: 2 },
});
