import { useRouter } from 'expo-router';
import { FlatList, RefreshControl, StyleSheet } from 'react-native';
import { OrderRow } from '../src/components/OrderRow';
import { EmptyView, ErrorView, LoadingView } from '../src/components/StateViews';
import { useRemoteData } from '../src/hooks/useRemoteData';
import api from '../src/services/api';
import { useTheme } from '../src/theme';
import type { OrderSummary } from '../src/types';
import { requireAccount } from '../src/components/AccountGate';

function OrdersScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const orders = useRemoteData(async () => (await api.get<OrderSummary[]>('/orders')).data, [], {
    refetchOnFocus: true,
  });

  if (orders.loading) {
    return <LoadingView />;
  }
  if (orders.error && !orders.data) {
    return <ErrorView message={orders.error} onRetry={() => void orders.reload()} />;
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      data={orders.data ?? []}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <OrderRow order={item} onPress={() => router.push(`/order/${item.id}`)} />}
      refreshControl={
        <RefreshControl
          refreshing={orders.refreshing}
          onRefresh={() => void orders.refresh()}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
      ListEmptyComponent={
        <EmptyView
          icon="cube-outline"
          title="No orders yet"
          message="Create a print from one of your photos."
          actionTitle="Create a print"
          onAction={() => router.replace('/home')}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 12 },
});

export default requireAccount(OrdersScreen, { icon: 'cube-outline', title: 'No orders yet', message: 'Your orders appear here after you create an account at checkout.' });
