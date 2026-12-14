import type { CreatePaymentIntentRequest } from '@snapprint/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, View } from 'react-native';
import { AddressLines } from '../src/components/AddressLines';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { Screen } from '../src/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '../src/components/StateViews';
import { Stepper } from '../src/components/Stepper';
import { SummaryRow } from '../src/components/SummaryRow';
import { MAX_QUANTITY, MIN_QUANTITY } from '../src/constants';
import { usePayment } from '../src/hooks/usePayment';
import { useQuote } from '../src/hooks/useQuote';
import { useRemoteData } from '../src/hooks/useRemoteData';
import api, { errorMessage } from '../src/services/api';
import { useAddressesStore } from '../src/store/addresses';
import { buildCalendarData, useCalendarStore } from '../src/store/calendar';
import { useConfigStore, useCurrency } from '../src/store/config';
import { useEditorStore } from '../src/store/editor';
import { useTheme } from '../src/theme';
import type { ProductItem } from '../src/types';
import { firstParam, formatMoney, MONTH_NAMES } from '../src/utils/format';
import { requireAccount } from '../src/components/AccountGate';

function parseQuantity(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(parsed)) return MIN_QUANTITY;
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, parsed));
}

function CheckoutScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams();
  const variantId = firstParam(params.variantId);
  const isCalendar = firstParam(params.calendar) === '1';
  const [quantity, setQuantity] = useState(() => parseQuantity(firstParam(params.quantity)));
  const [addressId, setAddressId] = useState<string | null>(null);

  const addresses = useAddressesStore((state) => state.addresses);
  const addressesLoaded = useAddressesStore((state) => state.loaded);
  const addressesError = useAddressesStore((state) => state.error);
  const loadAddresses = useAddressesStore((state) => state.load);
  const consumePickedAddress = useAddressesStore((state) => state.consumePickedAddress);

  const editorDesignId = useEditorStore((state) => state.designId);
  const editorPreviewUri = useEditorStore((state) => state.preview?.uri ?? state.placeholderUri);
  const clearEditor = useEditorStore((state) => state.clear);
  const calendar = useCalendarStore();
  const paymentMode = useConfigStore((state) => state.config?.paymentMode);
  const currency = useCurrency();

  const designId = isCalendar ? calendar.coverDesign?.id : editorDesignId;
  const previewUri = isCalendar ? calendar.photos[0]?.localUri : editorPreviewUri;

  const product = useRemoteData(async () => {
    const response = await api.get<ProductItem[]>('/products');
    for (const item of response.data) {
      const variant = item.variants.find((v) => v.id === variantId);
      if (variant) return { product: item, variant };
    }
    throw new Error('This product is no longer available. Please choose another one.');
  }, [variantId]);

  const { quote, loading: quoteLoading, error: quoteError, retry: retryQuote } = useQuote(
    variantId,
    quantity,
    addressId
  );
  const { pay, paying } = usePayment();

  // Reload addresses whenever the screen is shown, so new or edited addresses appear.
  useFocusEffect(
    useCallback(() => {
      void loadAddresses().then(() => {
        const picked = consumePickedAddress();
        const list = useAddressesStore.getState().addresses;
        setAddressId((current) => {
          if (picked && list.some((a) => a.id === picked)) return picked;
          if (current && list.some((a) => a.id === current)) return current;
          return (list.find((a) => a.isDefault) ?? list[0])?.id ?? null;
        });
      });
    }, [loadAddresses, consumePickedAddress])
  );

  if (!variantId || !designId) {
    return (
      <EmptyView
        icon="alert-circle-outline"
        title="Nothing to check out"
        message="Your design was not found. Please start again."
        actionTitle="Go to home"
        onAction={() => router.replace('/home')}
      />
    );
  }
  if (product.loading) {
    return <LoadingView />;
  }
  if (product.error || !product.data) {
    return <ErrorView message={product.error ?? 'Product not found.'} onRetry={() => void product.reload()} />;
  }

  const calendarData = isCalendar ? buildCalendarData(calendar) : null;

  const submit = async () => {
    if (!addressId) return;
    if (isCalendar && !calendarData) {
      Alert.alert('Calendar incomplete', 'Add at least one photo to your calendar.');
      return;
    }
    const request: CreatePaymentIntentRequest = {
      designId,
      productVariantId: variantId,
      quantity,
      addressId,
      ...(calendarData ? { calendarData } : {}),
    };
    try {
      const orderId = await pay(request);
      if (!orderId) return;
      if (router.canDismiss()) router.dismissAll();
      router.push(`/order/${orderId}`);
      // Clear the finished design once the screens have closed.
      setTimeout(() => {
        if (isCalendar) calendar.clear();
        else clearEditor();
      }, 500);
    } catch (error) {
      Alert.alert('Payment failed', errorMessage(error));
    }
  };

  const { product: item, variant } = product.data;
  const canPay = Boolean(addressId && quote && !quoteLoading && !paying);

  return (
    <Screen
      footer={
        <>
          <Button
            title={quote ? `Pay ${formatMoney(quote.totalCents, quote.currency)}` : 'Pay'}
            icon="lock-closed-outline"
            onPress={() => void submit()}
            loading={paying}
            disabled={!canPay}
          />
          {paymentMode === 'mock' ? (
            <AppText variant="small" style={styles.center}>
              Test mode: no money is charged.
            </AppText>
          ) : null}
        </>
      }
    >
      <Card style={styles.productCard}>
        {previewUri ? (
          <Image source={{ uri: previewUri }} style={[styles.preview, { borderColor: colors.border }]} resizeMode="contain" />
        ) : null}
        <View style={styles.flex}>
          <AppText variant="heading">{item.title}</AppText>
          <AppText variant="muted">{variant.size}</AppText>
          {calendarData ? (
            <AppText variant="small">
              12 months from {MONTH_NAMES[calendarData.startMonth - 1]} {calendarData.startYear} · {calendarData.photos.length}{' '}
              photo{calendarData.photos.length === 1 ? '' : 's'}
            </AppText>
          ) : null}
          <AppText variant="label" tone="primary">
            {formatMoney(variant.priceCents, currency)} each
          </AppText>
        </View>
      </Card>

      <Card style={styles.row}>
        <AppText variant="label">Quantity</AppText>
        <Stepper value={quantity} min={MIN_QUANTITY} max={MAX_QUANTITY} onChange={setQuantity} accessibilityLabel="quantity" />
      </Card>

      <View style={styles.section}>
        <View style={styles.row}>
          <AppText variant="heading">Ship to</AppText>
          <Button
            title="Add address"
            icon="add"
            variant="ghost"
            small
            onPress={() => router.push({ pathname: '/addresses', params: { select: '1' } })}
          />
        </View>
        {!addressesLoaded && addressesError ? (
          <ErrorView inline message={addressesError} onRetry={() => void loadAddresses()} />
        ) : !addressesLoaded ? (
          <ActivityIndicator color={colors.primary} />
        ) : addresses.length === 0 ? (
          <EmptyView
            icon="location-outline"
            title="No shipping address"
            message="Add an address to see shipping costs."
            actionTitle="Add address"
            onAction={() => router.push({ pathname: '/addresses', params: { select: '1' } })}
          />
        ) : (
          addresses.map((address) => (
            <Card key={address.id} selected={address.id === addressId} onPress={() => setAddressId(address.id)}>
              <AddressLines address={address} />
            </Card>
          ))
        )}
      </View>

      <Card style={styles.section}>
        <AppText variant="heading">Summary</AppText>
        {!addressId ? (
          <AppText variant="muted">Choose an address to calculate shipping and tax.</AppText>
        ) : quoteError ? (
          <ErrorView inline message={quoteError} onRetry={retryQuote} />
        ) : !quote ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <View style={[styles.summary, quoteLoading && styles.dimmed]}>
            <SummaryRow label="Subtotal" value={formatMoney(quote.subtotalCents, quote.currency)} />
            <SummaryRow label="Shipping" value={formatMoney(quote.shippingCents, quote.currency)} />
            <SummaryRow label="Tax" value={formatMoney(quote.taxCents, quote.currency)} />
            <SummaryRow label="Total" value={formatMoney(quote.totalCents, quote.currency)} total />
            <AppText variant="small">
              Estimated delivery: {quote.estimatedDays} day{quote.estimatedDays === 1 ? '' : 's'} after production.
            </AppText>
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  center: { textAlign: 'center' },
  productCard: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  preview: { width: 96, height: 96, borderRadius: 10, borderWidth: 1, backgroundColor: '#111827' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: { gap: 10 },
  summary: { gap: 8 },
  dimmed: { opacity: 0.5 },
});

export default requireAccount(CheckoutScreen, { icon: 'cart-outline', title: 'Almost there', message: 'Create an account (or sign in) to pay and tell us where to send your print.' });
