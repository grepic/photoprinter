import type { Address } from '@snapprint/shared';
import { create } from 'zustand';
import api, { errorMessage } from '../services/api';
import type { AddressFormValues } from '../utils/validation';

interface AddressesStore {
  addresses: Address[];
  loaded: boolean;
  loading: boolean;
  error: string | null;
  /** Address chosen or just saved on the addresses screen, picked up by checkout. */
  pickedAddressId: string | null;

  load: () => Promise<void>;
  save: (values: AddressFormValues, id?: string) => Promise<Address>;
  remove: (id: string) => Promise<void>;
  setDefault: (id: string) => Promise<void>;
  pickAddress: (id: string) => void;
  consumePickedAddress: () => string | null;
}

function toPayload(values: AddressFormValues) {
  const line2 = values.line2.trim();
  return {
    recipientName: values.recipientName.trim(),
    line1: values.line1.trim(),
    line2: line2 || undefined,
    city: values.city.trim(),
    state: values.state.trim(),
    zip: values.zip.trim(),
    country: values.country.trim().toUpperCase(),
    phone: values.phone.trim(),
    isDefault: values.isDefault,
  };
}

export const useAddressesStore = create<AddressesStore>()((set, get) => ({
  addresses: [],
  loaded: false,
  loading: false,
  error: null,
  pickedAddressId: null,

  load: async () => {
    set({ loading: true, error: null });
    try {
      const response = await api.get<Address[]>('/addresses');
      set({ addresses: response.data, loaded: true, loading: false });
    } catch (error) {
      set({ loading: false, error: errorMessage(error) });
    }
  },

  save: async (values, id) => {
    const payload = toPayload(values);
    const response = id
      ? await api.patch<Address>(`/addresses/${id}`, payload)
      : await api.post<Address>('/addresses', payload);
    // Reload: changing the default address changes the other addresses too.
    await get().load();
    return response.data;
  },

  remove: async (id) => {
    await api.delete(`/addresses/${id}`);
    set((state) => ({
      addresses: state.addresses.filter((address) => address.id !== id),
      pickedAddressId: state.pickedAddressId === id ? null : state.pickedAddressId,
    }));
  },

  setDefault: async (id) => {
    await api.patch(`/addresses/${id}`, { isDefault: true });
    await get().load();
  },

  pickAddress: (id) => set({ pickedAddressId: id }),

  consumePickedAddress: () => {
    const id = get().pickedAddressId;
    if (id) set({ pickedAddressId: null });
    return id;
  },
}));
