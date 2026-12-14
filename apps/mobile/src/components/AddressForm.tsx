import type { Address } from '@snapprint/shared';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useTheme } from '../theme';
import { AddressFormErrors, AddressFormValues, validateAddress } from '../utils/validation';
import { AppText } from './AppText';
import { Button } from './Button';
import { Chip } from './Chip';
import { TextField } from './TextField';

const QUICK_COUNTRIES = ['US', 'CZ', 'SK', 'DE', 'GB'];

function initialValues(address?: Address): AddressFormValues {
  return {
    recipientName: address?.recipientName ?? '',
    line1: address?.line1 ?? '',
    line2: address?.line2 ?? '',
    city: address?.city ?? '',
    state: address?.state ?? '',
    zip: address?.zip ?? '',
    country: address?.country ?? 'US',
    phone: address?.phone ?? '',
    isDefault: address?.isDefault ?? false,
  };
}

interface Props {
  address?: Address;
  submitting: boolean;
  serverError: string | null;
  onSubmit: (values: AddressFormValues) => void;
  onCancel: () => void;
}

export function AddressForm({ address, submitting, serverError, onSubmit, onCancel }: Props) {
  const { colors } = useTheme();
  const [values, setValues] = useState<AddressFormValues>(() => initialValues(address));
  const [errors, setErrors] = useState<AddressFormErrors>({});

  const set = <K extends keyof AddressFormValues>(key: K, value: AddressFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const setCountry = (text: string) => set('country', text.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 2));

  const submit = () => {
    const nextErrors = validateAddress(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) onSubmit(values);
  };

  return (
    <View style={styles.form}>
      {serverError ? <AppText tone="danger">{serverError}</AppText> : null}
      <TextField
        label="Recipient name"
        value={values.recipientName}
        onChangeText={(text) => set('recipientName', text)}
        autoComplete="name"
        textContentType="name"
        maxLength={100}
        error={errors.recipientName}
      />
      <TextField
        label="Address line 1"
        placeholder="Street and number"
        value={values.line1}
        onChangeText={(text) => set('line1', text)}
        autoComplete="street-address"
        textContentType="streetAddressLine1"
        maxLength={200}
        error={errors.line1}
      />
      <TextField
        label="Address line 2 (optional)"
        placeholder="Apartment, suite, floor"
        value={values.line2}
        onChangeText={(text) => set('line2', text)}
        textContentType="streetAddressLine2"
        maxLength={200}
        error={errors.line2}
      />
      <TextField
        label="City"
        value={values.city}
        onChangeText={(text) => set('city', text)}
        textContentType="addressCity"
        maxLength={100}
        error={errors.city}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField
            label="State / region"
            value={values.state}
            onChangeText={(text) => set('state', text)}
            autoCapitalize="characters"
            textContentType="addressState"
            maxLength={100}
            error={errors.state}
            hint={values.country === 'US' ? 'e.g. CA, NY' : 'Optional'}
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label="ZIP / postal code"
            value={values.zip}
            onChangeText={(text) => set('zip', text)}
            autoCapitalize="characters"
            autoComplete="postal-code"
            textContentType="postalCode"
            maxLength={20}
            error={errors.zip}
          />
        </View>
      </View>
      <TextField
        label="Country"
        value={values.country}
        onChangeText={setCountry}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={2}
        error={errors.country}
        hint="2-letter country code (ISO), e.g. US, CZ, DE."
      />
      <View style={styles.chips}>
        {QUICK_COUNTRIES.map((code) => (
          <Chip key={code} label={code} selected={values.country === code} onPress={() => set('country', code)} />
        ))}
      </View>
      <TextField
        label="Phone"
        value={values.phone}
        onChangeText={(text) => set('phone', text)}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={30}
        error={errors.phone}
        hint="The carrier may call about the delivery."
      />
      <View style={styles.switchRow}>
        <AppText variant="label">Use as default address</AppText>
        <Switch
          value={values.isDefault}
          onValueChange={(value) => set('isDefault', value)}
          trackColor={{ true: colors.primary, false: colors.border }}
        />
      </View>
      <Button title="Save address" onPress={submit} loading={submitting} />
      <Button title="Cancel" variant="secondary" onPress={onCancel} disabled={submitting} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
