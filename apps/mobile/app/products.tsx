import type { ProductType } from '@snapprint/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { Screen } from '../src/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '../src/components/StateViews';
import { Stepper } from '../src/components/Stepper';
import { MAX_QUANTITY, MIN_QUANTITY } from '../src/constants';
import { useRemoteData } from '../src/hooks/useRemoteData';
import api from '../src/services/api';
import { useCurrency } from '../src/store/config';
import type { ProductItem, ProductVariantItem } from '../src/types';
import { firstParam, formatMoney } from '../src/utils/format';

const PRODUCT_TYPES: readonly ProductType[] = ['print', 'poster', 'canvas', 'calendar'];

function parseType(value: string | undefined): ProductType | undefined {
  return PRODUCT_TYPES.find((type) => type === value);
}

export default function ProductsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const type = parseType(firstParam(params.type));
  const isCalendar = firstParam(params.calendar) === '1';
  const currency = useCurrency();
  const [selected, setSelected] = useState<ProductVariantItem | null>(null);
  const [quantity, setQuantity] = useState(MIN_QUANTITY);

  const products = useRemoteData(
    async () => {
      const response = await api.get<ProductItem[]>('/products', { params: type ? { type } : undefined });
      // Calendars need calendar data, so they are only offered in the calendar flow.
      return response.data.filter(
        (product) => product.variants.length > 0 && (isCalendar || product.type !== 'calendar')
      );
    },
    [type, isCalendar]
  );

  if (products.loading) {
    return <LoadingView />;
  }
  if (products.error) {
    return <ErrorView message={products.error} onRetry={() => void products.reload()} />;
  }

  const goToCheckout = () => {
    if (!selected) return;
    router.push({
      pathname: '/checkout',
      params: {
        variantId: selected.id,
        quantity: String(quantity),
        ...(isCalendar ? { calendar: '1' } : {}),
      },
    });
  };

  const list = products.data ?? [];

  return (
    <Screen
      refreshing={products.refreshing}
      onRefresh={() => void products.refresh()}
      footer={
        <>
          <View style={styles.footerRow}>
            <AppText variant="label">Quantity</AppText>
            <Stepper
              value={quantity}
              min={MIN_QUANTITY}
              max={MAX_QUANTITY}
              onChange={setQuantity}
              accessibilityLabel="quantity"
            />
          </View>
          <Button
            title={
              selected
                ? `Next · ${formatMoney(selected.priceCents * quantity, currency)} + shipping`
                : 'Select a size'
            }
            onPress={goToCheckout}
            disabled={!selected}
          />
        </>
      }
    >
      {list.length === 0 ? (
        <EmptyView icon="pricetags-outline" title="No products available" message="Please try again later." />
      ) : (
        list.map((product) => (
          <Card key={product.id} style={styles.product}>
            <AppText variant="heading">{product.title}</AppText>
            {product.description ? <AppText variant="muted">{product.description}</AppText> : null}
            <View style={styles.variants}>
              {product.variants.map((variant) => (
                <Card
                  key={variant.id}
                  selected={selected?.id === variant.id}
                  onPress={() => setSelected(variant)}
                  style={styles.variant}
                >
                  <View style={styles.flex}>
                    <AppText variant="label">{variant.size}</AppText>
                    {variant.title && variant.title !== variant.size ? (
                      <AppText variant="small">{variant.title}</AppText>
                    ) : null}
                  </View>
                  <AppText variant="label" tone="primary">
                    {formatMoney(variant.priceCents, currency)}
                  </AppText>
                </Card>
              ))}
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  product: { gap: 10 },
  variants: { gap: 8 },
  variant: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
