import type { ShippingSnapshot } from '@snapprint/shared';
import { View } from 'react-native';
import { AppText } from './AppText';

/** Recipient, street, city line, country and phone of an address. */
export function AddressLines({ address }: { address: ShippingSnapshot }) {
  const cityLine = [address.city, address.state, address.zip].filter((part) => part && part.trim()).join(', ');
  return (
    <View>
      <AppText variant="label">{address.recipientName}</AppText>
      <AppText variant="muted">{address.line1}</AppText>
      {address.line2 ? <AppText variant="muted">{address.line2}</AppText> : null}
      <AppText variant="muted">{cityLine}</AppText>
      <AppText variant="muted">{address.country}</AppText>
      <AppText variant="small">{address.phone}</AppText>
    </View>
  );
}
