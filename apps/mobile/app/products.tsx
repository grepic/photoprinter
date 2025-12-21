import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import api from '../src/services/api';
import { ProductCatalogItem, ProductVariant } from '@snapprint/shared';

export default function ProductsScreen() {
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      const response = await api.get('/products');
      setProducts(response.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    if (!selectedVariant) {
      Alert.alert('Please select a product');
      return;
    }
    router.push({
      pathname: '/checkout',
      params: { variantId: selectedVariant },
    });
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.content}>
        <Text style={styles.title}>Select Your Product</Text>

        {products.map((product) => (
          <View key={product.id} style={styles.productCard}>
            <Text style={styles.productTitle}>{product.title}</Text>
            <Text style={styles.productDescription}>{product.description}</Text>

            <View style={styles.variants}>
              {product.variants.map((variant: any) => (
                <TouchableOpacity
                  key={variant.id}
                  style={[
                    styles.variantButton,
                    selectedVariant === variant.id && styles.variantButtonActive,
                  ]}
                  onPress={() => setSelectedVariant(variant.id)}
                >
                  <Text
                    style={[
                      styles.variantText,
                      selectedVariant === variant.id && styles.variantTextActive,
                    ]}
                  >
                    {variant.size}
                  </Text>
                  <Text
                    style={[
                      styles.variantPrice,
                      selectedVariant === variant.id && styles.variantPriceActive,
                    ]}
                  >
                    ${(variant.priceCents / 100).toFixed(2)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      <TouchableOpacity
        style={[styles.nextButton, !selectedVariant && styles.nextButtonDisabled]}
        onPress={handleNext}
        disabled={!selectedVariant}
      >
        <Text style={styles.nextButtonText}>Next: Checkout</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  productCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
  },
  productTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
    color: '#1f2937',
  },
  productDescription: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 15,
  },
  variants: {
    gap: 10,
  },
  variantButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#d1d5db',
  },
  variantButtonActive: {
    borderColor: '#6366f1',
    backgroundColor: '#eef2ff',
  },
  variantText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
  },
  variantTextActive: {
    color: '#6366f1',
  },
  variantPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#374151',
  },
  variantPriceActive: {
    color: '#6366f1',
  },
  nextButton: {
    backgroundColor: '#6366f1',
    padding: 15,
    margin: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  nextButtonDisabled: {
    opacity: 0.5,
  },
  nextButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
