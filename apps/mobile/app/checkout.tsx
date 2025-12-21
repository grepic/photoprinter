import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useStripe } from '@stripe/stripe-react-native';
import api from '../src/services/api';
import { useEditorStore } from '../src/store/editor';

export default function CheckoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const editorState = useEditorStore((state) => state.editorState);

  const [loading, setLoading] = useState(false);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);

  useEffect(() => {
    loadAddresses();
  }, []);

  const loadAddresses = async () => {
    try {
      const response = await api.get('/addresses');
      setAddresses(response.data);
      const defaultAddr = response.data.find((a: any) => a.isDefault);
      if (defaultAddr) {
        setSelectedAddress(defaultAddr.id);
      } else if (response.data.length > 0) {
        setSelectedAddress(response.data[0].id);
      }
    } catch (error) {
      console.error('Failed to load addresses:', error);
    }
  };

  const handleCheckout = async () => {
    if (!selectedAddress) {
      Alert.alert('Error', 'Please select a shipping address');
      return;
    }

    if (!editorState) {
      Alert.alert('Error', 'No design found');
      return;
    }

    setLoading(true);
    try {
      // Create design on server
      const designResponse = await api.post('/designs', {
        editorState,
        sourceImageKey: editorState.sourceImageKey,
      });

      // Create payment intent
      const paymentResponse = await api.post('/payments/create-intent', {
        designId: designResponse.data.id,
        productVariantId: params.variantId,
        quantity: 1,
        addressId: selectedAddress,
      });

      // Initialize payment sheet
      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: paymentResponse.data.clientSecret,
        merchantDisplayName: 'SnapPrint Pro',
      });

      if (initError) {
        throw new Error(initError.message);
      }

      // Present payment sheet
      const { error: paymentError } = await presentPaymentSheet();

      if (paymentError) {
        if (paymentError.code !== 'Canceled') {
          Alert.alert('Payment failed', paymentError.message);
        }
      } else {
        Alert.alert(
          'Success!',
          'Your order has been placed',
          [
            {
              text: 'View Order',
              onPress: () => router.replace(`/order/${paymentResponse.data.orderId}`),
            },
          ]
        );
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to process payment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.content}>
        <Text style={styles.title}>Shipping Address</Text>

        {addresses.length === 0 ? (
          <Text style={styles.noAddress}>No addresses found. Please add one.</Text>
        ) : (
          addresses.map((address) => (
            <TouchableOpacity
              key={address.id}
              style={[
                styles.addressCard,
                selectedAddress === address.id && styles.addressCardActive,
              ]}
              onPress={() => setSelectedAddress(address.id)}
            >
              <Text style={styles.addressName}>{address.recipientName}</Text>
              <Text style={styles.addressText}>{address.line1}</Text>
              {address.line2 && <Text style={styles.addressText}>{address.line2}</Text>}
              <Text style={styles.addressText}>
                {address.city}, {address.state} {address.zip}
              </Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <TouchableOpacity
        style={[styles.checkoutButton, loading && styles.checkoutButtonDisabled]}
        onPress={handleCheckout}
        disabled={loading || !selectedAddress}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.checkoutButtonText}>Place Order</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#1f2937',
  },
  noAddress: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 20,
  },
  addressCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    borderWidth: 2,
    borderColor: '#d1d5db',
  },
  addressCardActive: {
    borderColor: '#6366f1',
    backgroundColor: '#eef2ff',
  },
  addressName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
    color: '#1f2937',
  },
  addressText: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 2,
  },
  checkoutButton: {
    backgroundColor: '#6366f1',
    padding: 15,
    margin: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  checkoutButtonDisabled: {
    opacity: 0.5,
  },
  checkoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
