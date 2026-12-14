import type { Address } from '@snapprint/shared';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { AddressForm } from '../src/components/AddressForm';
import { AddressLines } from '../src/components/AddressLines';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { Screen } from '../src/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '../src/components/StateViews';
import { errorMessage } from '../src/services/api';
import { useAddressesStore } from '../src/store/addresses';
import { confirmAsync } from '../src/utils/dialogs';
import { firstParam } from '../src/utils/format';
import type { AddressFormValues } from '../src/utils/validation';
import { requireAccount } from '../src/components/AccountGate';

type Mode = { kind: 'list' } | { kind: 'new' } | { kind: 'edit'; address: Address };

function AddressesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const selectMode = firstParam(params.select) === '1';
  const { addresses, loaded, loading, error, load, save, remove, setDefault, pickAddress } = useAddressesStore();
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const openedEmptyForm = useRef(false);

  useEffect(() => {
    void load();
  }, [load]);

  // Coming from checkout without any address: go straight to the form.
  useEffect(() => {
    if (selectMode && loaded && addresses.length === 0 && !openedEmptyForm.current) {
      openedEmptyForm.current = true;
      setMode({ kind: 'new' });
    }
  }, [selectMode, loaded, addresses.length]);

  const openForm = (next: Mode) => {
    setFormError(null);
    setMode(next);
  };

  const submit = async (values: AddressFormValues) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const saved = await save(values, mode.kind === 'edit' ? mode.address.id : undefined);
      if (selectMode) {
        pickAddress(saved.id);
        router.back();
      } else {
        setMode({ kind: 'list' });
      }
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const choose = (address: Address) => {
    pickAddress(address.id);
    router.back();
  };

  const makeDefault = async (address: Address) => {
    setBusyId(address.id);
    try {
      await setDefault(address.id);
    } catch (err) {
      Alert.alert('Could not update the address', errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async (address: Address) => {
    const confirmed = await confirmAsync({
      title: 'Delete address?',
      message: `${address.recipientName}, ${address.line1}, ${address.city}`,
      confirmText: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;
    setBusyId(address.id);
    try {
      await remove(address.id);
    } catch (err) {
      Alert.alert('Could not delete the address', errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  if (mode.kind !== 'list') {
    return (
      <>
        <Stack.Screen options={{ title: mode.kind === 'new' ? 'New address' : 'Edit address' }} />
        <Screen>
          <AddressForm
            address={mode.kind === 'edit' ? mode.address : undefined}
            submitting={submitting}
            serverError={formError}
            onSubmit={(values) => void submit(values)}
            onCancel={() => setMode({ kind: 'list' })}
          />
        </Screen>
      </>
    );
  }

  if (!loaded && loading) {
    return <LoadingView />;
  }
  if (!loaded && error) {
    return <ErrorView message={error} onRetry={() => void load()} />;
  }

  return (
    <>
      <Stack.Screen options={{ title: selectMode ? 'Choose address' : 'Addresses' }} />
      <Screen
        refreshing={loaded && loading}
        onRefresh={() => void load()}
        footer={<Button title="Add new address" icon="add" onPress={() => openForm({ kind: 'new' })} />}
      >
        {selectMode && addresses.length > 0 ? (
          <AppText variant="muted">Tap an address to ship your order there.</AppText>
        ) : null}
        {addresses.length === 0 ? (
          <EmptyView icon="location-outline" title="No addresses yet" message="Add where your prints should be shipped." />
        ) : (
          addresses.map((address) => (
            <Card key={address.id} onPress={selectMode ? () => choose(address) : undefined} style={styles.card}>
              <View style={styles.header}>
                <View style={styles.flex}>
                  <AddressLines address={address} />
                </View>
                {address.isDefault ? (
                  <AppText variant="small" tone="primary">
                    Default
                  </AppText>
                ) : null}
              </View>
              <View style={styles.actions}>
                <Button title="Edit" variant="secondary" small icon="create-outline" onPress={() => openForm({ kind: 'edit', address })} />
                {!address.isDefault ? (
                  <Button
                    title="Make default"
                    variant="secondary"
                    small
                    loading={busyId === address.id}
                    onPress={() => void makeDefault(address)}
                  />
                ) : null}
                <Button
                  title="Delete"
                  variant="ghost"
                  small
                  icon="trash-outline"
                  disabled={busyId === address.id}
                  onPress={() => void confirmDelete(address)}
                />
              </View>
            </Card>
          ))
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 12 },
  header: { flexDirection: 'row', gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

export default requireAccount(AddressesScreen, { icon: 'location-outline', title: 'Addresses need an account', message: 'Create an account (or sign in) to save delivery addresses.' });
